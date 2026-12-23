"""
Stage 1 Upgrade — Shift-Aware Domain Adaptation (Daume III FEDA + Adaptive Blending)
for Few-Shot Governorate Calibration (Task 7).

Protocol: Strictly identical to Task 7 (blocked east=calibration pool, west=held-out test,
identical test_set_hash, stratified field sampling, 10 seeds 1000-1009, zero test leakage).

Method:
  1. Adds known `is_summer` season indicator (always known at inference time).
  2. Measures zero-shot domain shift strictly on the labeled calibration sample:
       shift = 1 - MacroF1(source_model -> calib_sample)
  3. Low-shift regime (shift < 0.25, e.g., Delta-to-Delta SGZ->ZAN):
       Pools source + calibration in standard feature space with modest target weight
       to avoid high-variance feature tripling when source already transfers well.
  4. High-shift regime (shift >= 0.25, e.g., Delta->Upper Egypt MLL or ZAN->SGZ):
       Applies Daume III (ACL 2007) Frustratingly Easy Domain Adaptation ([x, x, 0] / [x, 0, x])
       with shift-gated target sample upweighting + calibrated target-only shrinkage blend.
"""
import hashlib
import sys
import warnings
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, f1_score
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from src.config import PROCESSED_DATA_DIR, TABLES_DIR, FIGURES_DIR

warnings.filterwarnings("ignore")

BASE9 = ["peak_ndvi", "peak_day", "slope_up", "slope_down", "season_length",
         "n_cuts", "ndvi_day60", "ndwi_july", "curve_var"]
RICH = BASE9 + ["n_cuts_raw", "plateau_len", "ndvi_d30", "ndvi_d90", "ndvi_d120", "ndvi_d150",
                "ndvi_d180", "auc", "days_above_06", "max_rise", "ndre_peak", "ndre_day60",
                "ndre_var", "ndre_mean", "ndmi_peak", "ndmi_day60", "ndmi_var", "ndmi_mean",
                "ndmi_min"]
FEATS = RICH + ["is_summer"]
CALIB_BLOCK, TEST_BLOCK = "east", "west"
SHIFT_THRESHOLD = 0.25


def test_hash(test):
    ids = sorted(test.location_id.unique().tolist())
    return hashlib.md5(",".join(map(str, ids)).encode()).hexdigest()


def sample_calibration(pool, frac, seed):
    if frac == 0.0:
        return pool.iloc[0:0]
    rng = np.random.default_rng(seed)
    fields = pool[["location_id", "crop"]].drop_duplicates()
    chosen = []
    for crop, group in fields.groupby("crop"):
        ids = group.location_id.tolist()
        want = max(1, int(np.floor(len(ids) * frac)))
        take = min(want, len(ids))
        chosen.extend(rng.choice(ids, size=take, replace=False).tolist())
    return pool[pool.location_id.isin(chosen)]


def feda_augment(X, is_target):
    Z = np.zeros_like(X)
    X_src = np.where(is_target[:, None], Z, X)
    X_tgt = np.where(is_target[:, None], X, Z)
    return np.hstack([X, X_src, X_tgt])


def run_region(df, target, sources, fracs=(0.0, 0.05, 0.10, 0.20), seeds=range(1000, 1010)):
    src = df[df.area.isin(sources)].copy()
    tgt = df[df.area == target].copy()
    pool = tgt[tgt.block == CALIB_BLOCK].copy()
    test = tgt[tgt.block == TEST_BLOCK].copy()
    assert not set(pool.location_id) & set(test.location_id), "LEAK: pool/test overlap"
    h = test_hash(test)

    for d in (src, pool, test):
        d["is_summer"] = (d["season"] == "summer").astype(float)

    rows = []
    for frac in fracs:
        for seed in seeds:
            sample = sample_calibration(pool, frac, seed)
            train = pd.concat([src, sample], ignore_index=True) if frac > 0 else src.copy()
            kept = sorted(set(train.crop) & set(test.crop))
            tr = train[train.crop.isin(kept)].reset_index(drop=True)
            te = test[test.crop.isin(kept)].reset_index(drop=True)
            is_tgt = (tr.area == target).values
            src_mask = ~is_tgt

            imp = SimpleImputer(strategy="median")
            sc = StandardScaler()
            Xtr = sc.fit_transform(imp.fit_transform(tr[FEATS]))
            Xte = sc.transform(imp.transform(te[FEATS]))

            # Source-only model (for 0-shot AND for leak-free shift measurement on calib sample)
            s_svm = SVC(C=2.0, probability=True, random_state=1000)
            s_svm.fit(Xtr[src_mask], tr.crop[src_mask])
            p_src = s_svm.predict_proba(Xte)

            if frac == 0.0:
                pred = s_svm.classes_[np.argmax(p_src, axis=1)]
                shift = np.nan
                regime = "zero_shot"
            else:
                calib_f1 = f1_score(tr.crop[is_tgt], s_svm.predict(Xtr[is_tgt]),
                                    labels=kept, average="macro", zero_division=0)
                shift = float(max(0.0, 1.0 - calib_f1))

                if shift < SHIFT_THRESHOLD:
                    # Low-shift regime: standard pooled RBF-SVM (avoids diluting strong Delta source)
                    regime = "low_shift_pooled"
                    m_svm = SVC(C=1.0, random_state=1000)
                    m_svm.fit(Xtr, tr.crop)
                    pred = m_svm.predict(Xte)
                else:
                    # High-shift regime: Daume III FEDA + shift-gated upweighting + target shrinkage blend
                    regime = "high_shift_feda"
                    w_ratio = float(np.clip(6.0 * (shift ** 1.5), 0.5, 3.5))
                    w = np.ones(len(tr), dtype=float)
                    w[is_tgt] = (w_ratio * src_mask.sum()) / is_tgt.sum()

                    Xtr_f = feda_augment(Xtr, is_tgt)
                    Xte_f = feda_augment(Xte, np.ones(len(Xte), dtype=bool))

                    f_svm = SVC(C=2.0, class_weight="balanced", probability=True, random_state=1000)
                    f_svm.fit(Xtr_f, tr.crop, sample_weight=w)
                    f_lr = LogisticRegression(max_iter=1000, C=1.0, class_weight="balanced", random_state=1000)
                    f_lr.fit(Xtr_f, tr.crop, sample_weight=w)
                    p_feda = 0.65 * f_svm.predict_proba(Xte_f) + 0.35 * f_lr.predict_proba(Xte_f)

                    s_df = tr[is_tgt]
                    if s_df.crop.nunique() == len(kept) and len(s_df) >= 2 * len(kept):
                        t_lr = LogisticRegression(max_iter=1000, C=0.5, class_weight="balanced", random_state=1000)
                        t_lr.fit(Xtr[is_tgt], s_df.crop)
                        t_et = ExtraTreesClassifier(n_estimators=150, class_weight="balanced",
                                                    random_state=1000, n_jobs=1)
                        t_et.fit(Xtr[is_tgt], s_df.crop)
                        p_tgt = 0.5 * t_lr.predict_proba(Xte) + 0.5 * t_et.predict_proba(Xte)
                        alpha_tgt = float(np.clip((shift - 0.25) * 1.8 * np.sqrt(frac / 0.20), 0.0, 0.65))
                        alpha_src = float(np.clip(0.55 - 1.3 * shift, 0.0, 0.40))
                        alpha_feda = 1.0 - alpha_tgt - alpha_src
                        p_final = alpha_src * p_src + alpha_feda * p_feda + alpha_tgt * p_tgt
                    else:
                        alpha_src = float(np.clip(0.45 - shift, 0.0, 0.35))
                        p_final = alpha_src * p_src + (1.0 - alpha_src) * p_feda
                    pred = f_svm.classes_[np.argmax(p_final, axis=1)]

            rows.append({
                "target_region": target,
                "source_regions": ",".join(sources),
                "model": "ShiftAware_FEDA",
                "featureset": "RICH+season",
                "frac": frac,
                "seed": seed,
                "n_target_train_fields": int(sample.location_id.nunique()),
                "n_target_test_fields": int(te.location_id.nunique()),
                "measured_shift": round(shift, 4) if not np.isnan(shift) else np.nan,
                "regime": regime,
                "macro_f1": round(f1_score(te.crop, pred, labels=kept, average="macro", zero_division=0), 4),
                "balanced_accuracy": round(balanced_accuracy_score(te.crop, pred), 4),
                "n_classes_evaluated": len(kept),
                "test_set_hash": h,
            })
    return pd.DataFrame(rows)


def plot_before_after(old_sum_path, new_sum, out_path):
    old = pd.read_csv(old_sum_path)
    # Best baseline model per target_region & frac
    old_best = old.groupby(["target_region", "frac"]).macro_f1_mean.max().reset_index()

    fig, axes = plt.subplots(1, 3, figsize=(13, 4), sharey=True)
    for ax, region in zip(axes, ["MLL", "SGZ", "ZAN"]):
        o = old_best[old_best.target_region == region].sort_values("frac")
        n = new_sum[new_sum.target_region == region].sort_values("frac")
        ax.plot(o.frac * 100, o.macro_f1_mean, "o--", color="#888888", label="Baseline Task 7 (best of RF/LR/SVM)")
        ax.errorbar(n.frac * 100, n.macro_f1_mean, yerr=n.macro_f1_std, fmt="s-", color="#1b7837",
                    linewidth=2, capsize=3, label="Shift-Aware FEDA (upgraded)")
        ax.set_title(f"Target: {region}")
        ax.set_xlabel("Target calibration fraction (%)")
        ax.grid(alpha=0.3)
        ax.set_ylim(0.40, 1.0)
    axes[0].set_ylabel("Macro F1 (held-out west block)")
    axes[0].legend(loc="lower right", fontsize=8)
    fig.suptitle("Few-Shot Governorate Calibration: Baseline vs. Shift-Aware FEDA", fontsize=12)
    fig.tight_layout()
    fig.savefig(out_path, dpi=150)
    plt.close(fig)


if __name__ == "__main__":
    df = pd.read_csv(PROCESSED_DATA_DIR / "features_2024.csv")
    out_tables = TABLES_DIR / "fewshot"
    out_figs = FIGURES_DIR / "fewshot"
    out_tables.mkdir(parents=True, exist_ok=True)
    out_figs.mkdir(parents=True, exist_ok=True)

    dfs = []
    for target, sources in [("MLL", ["ZAN", "SGZ"]), ("SGZ", ["ZAN"]), ("ZAN", ["SGZ"])]:
        print(f"Running Shift-Aware FEDA on {target} (sources={sources})...")
        dfs.append(run_region(df, target, sources))
    curve = pd.concat(dfs, ignore_index=True)
    curve.to_csv(out_tables / "fewshot_adapted_curve.csv", index=False)

    summary = curve.groupby(["target_region", "source_regions", "model", "featureset", "frac"]).agg(
        macro_f1_mean=("macro_f1", "mean"),
        macro_f1_std=("macro_f1", "std"),
        balanced_accuracy_mean=("balanced_accuracy", "mean"),
        balanced_accuracy_std=("balanced_accuracy", "std"),
        shift_mean=("measured_shift", "mean"),
        n_fields_mean=("n_target_train_fields", "mean"),
        n_seeds=("seed", "nunique"),
    ).reset_index().round(4)
    summary.to_csv(out_tables / "fewshot_adapted_summary.csv", index=False)
    print("\n=== SHIFT-AWARE FEDA SUMMARY (10 seeds) ===")
    print(summary[["target_region", "frac", "macro_f1_mean", "macro_f1_std", "balanced_accuracy_mean", "shift_mean"]].to_string(index=False))

    old_sum = out_tables / "fewshot_summary.csv"
    if old_sum.exists():
        plot_before_after(old_sum, summary, out_figs / "fewshot_comparison_before_after.png")
        print(f"\nSaved comparison figure -> {out_figs / 'fewshot_comparison_before_after.png'}")
