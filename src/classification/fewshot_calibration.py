"""
Module : Task 7 - Few-Shot Target Calibration (Governorate Expansion)

Question: if a new governorate can label a small number of fields, how many is enough?

Design (per the Task 7 page):
  - Source region(s) train the model. The target region is split ONCE, up front, by field:
    calibration pool = east block, held-out test set = west block (blocked calibration,
    Step 7). The test set is fixed for the whole sweep and hashed; the hash is printed
    and stored on every run.
  - Calibration sampling is by field, stratified by crop, with a floor of one field per
    crop present in the pool. Shortfalls are recorded in the results row, never silent.
  - Fractions 0, 0.05, 0.10, 0.20 of the calibration-pool fields; seeds 1000-1009,
    identical across fractions. Mean and spread across seeds, never a single run.
  - Model and feature configuration held constant: the three Task 5 models on RICH (28).
    n_dates is a coverage artifact, not a crop property, and never reaches the model.
  - Scoring is restricted to crops present in both the training data and the test set;
    the restriction is stated in every row.

Inputs  : features_2024.csv (Task 3)
Outputs : fewshot_curve.csv, fewshot_summary.csv, fewshot_weak_classes.csv,
          test_set_hash.txt, figures/fewshot_<target>.png, figures/fewshot_weak_classes.png

Commands:
  python src/fewshot_calibration.py sweep --features features_2024.csv --target SGZ --source ZAN --fracs 0,0.05,0.10,0.20 --seeds 1000-1010 --out outputs/fewshot_curve.csv
  python src/fewshot_calibration.py sweep --features features_2024.csv --target ZAN --source SGZ --fracs 0,0.05,0.10,0.20 --seeds 1000-1010 --out outputs/fewshot_curve.csv --append
  python src/fewshot_calibration.py sweep --features features_2024.csv --target MLL --source ZAN,SGZ --fracs 0,0.05,0.10,0.20 --seeds 1000-1010 --out outputs/fewshot_curve.csv --append
  python src/fewshot_calibration.py summary --curve outputs/fewshot_curve.csv --out outputs/fewshot_summary.csv
  python src/fewshot_calibration.py plot --curve outputs/fewshot_curve.csv --weak outputs/fewshot_weak_classes.csv --outdir figures
"""
import argparse
import hashlib
import warnings
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, f1_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

warnings.filterwarnings("ignore")

BASE9 = ["peak_ndvi", "peak_day", "slope_up", "slope_down", "season_length",
         "n_cuts", "ndvi_day60", "ndwi_july", "curve_var"]
RICH = BASE9 + ["n_cuts_raw", "plateau_len", "ndvi_d30", "ndvi_d90", "ndvi_d120", "ndvi_d150",
                "ndvi_d180", "auc", "days_above_06", "max_rise", "ndre_peak", "ndre_day60",
                "ndre_var", "ndre_mean", "ndmi_peak", "ndmi_day60", "ndmi_var", "ndmi_mean",
                "ndmi_min"]
FEATURESET = "RICH"
WEAK_CLASSES = ["rice", "vegetables"]
CALIB_BLOCK, TEST_BLOCK = "east", "west"


def make_models():
    """The three Task 5 models, configuration frozen for the whole sweep."""
    return {
        "RandomForest": make_pipeline(
            SimpleImputer(strategy="median"),
            RandomForestClassifier(n_estimators=500, random_state=1000, n_jobs=-1)),
        "LogisticRegression": make_pipeline(
            SimpleImputer(strategy="median"), StandardScaler(),
            LogisticRegression(max_iter=2000, random_state=1000)),
        "SVM": make_pipeline(
            SimpleImputer(strategy="median"), StandardScaler(),
            SVC(random_state=1000)),
    }


def load_features(path):
    df = pd.read_csv(path)
    required = ["location_id", "area", "block", "season", "crop"] + RICH
    missing = [c for c in required if c not in df.columns]
    if missing:
        raise SystemExit(f"{path}: missing columns {missing}")
    return df


def test_hash(test):
    ids = sorted(test.location_id.unique().tolist())
    return hashlib.md5(",".join(map(str, ids)).encode()).hexdigest()


def sample_calibration(pool, frac, seed):
    """Stratified by crop, by field, floor of one field per crop. Returns (rows, shortfalls)."""
    if frac == 0.0:
        return pool.iloc[0:0], []
    rng = np.random.default_rng(seed)
    fields = pool[["location_id", "crop"]].drop_duplicates()
    chosen, shortfalls = [], []
    for crop, group in fields.groupby("crop"):
        ids = group.location_id.tolist()
        want = max(1, int(np.floor(len(ids) * frac)))
        take = min(want, len(ids))
        if take < want:
            shortfalls.append(f"{crop}[want {want}, pool {len(ids)}]")
        chosen.extend(rng.choice(ids, size=take, replace=False).tolist())
    return pool[pool.location_id.isin(chosen)], shortfalls


def run_sweep(args):
    df = load_features(args.features)
    sources = args.source.split(",")
    assert args.target not in sources, "target must not be a source"
    src = df[df.area.isin(sources)]
    tgt = df[df.area == args.target]
    pool = tgt[tgt.block == CALIB_BLOCK]
    test = tgt[tgt.block == TEST_BLOCK]
    assert not set(pool.location_id) & set(test.location_id), "LEAK: pool/test overlap"
    h = test_hash(test)
    print(f"target {args.target} | source {args.source} | pool ({CALIB_BLOCK}) "
          f"{pool.location_id.nunique()} fields | test ({TEST_BLOCK}) "
          f"{test.location_id.nunique()} fields | test hash {h}")

    fracs = [float(x) for x in args.fracs.split(",")]
    lo, hi = (int(x) for x in args.seeds.split("-"))
    seeds = list(range(lo, hi))

    rows, weak_rows = [], []
    for frac in fracs:
        for seed in seeds:
            sample, shortfalls = sample_calibration(pool, frac, seed)
            train = pd.concat([src, sample], ignore_index=True) if frac > 0 else src
            assert not set(sample.location_id) & set(test.location_id), "LEAK: sample/test overlap"
            kept = sorted(set(train.crop) & set(test.crop))
            dropped = sorted(set(test.crop) - set(kept))
            restriction = (f"kept={'+'.join(kept)}; dropped={'+'.join(dropped) or 'none'}; "
                           f"shortfalls={'+'.join(shortfalls) or 'none'}")
            tr = train[train.crop.isin(kept)]
            te = test[test.crop.isin(kept)]
            for name, model in make_models().items():
                pred = model.fit(tr[RICH], tr.crop).predict(te[RICH])
                rows.append({
                    "target_region": args.target, "source_regions": args.source,
                    "model": name, "featureset": FEATURESET, "frac": frac, "seed": seed,
                    "n_target_train_fields": int(sample.location_id.nunique()),
                    "n_target_test_fields": int(te.location_id.nunique()),
                    "macro_f1": round(f1_score(te.crop, pred, labels=kept, average="macro",
                                               zero_division=0), 4),
                    "balanced_accuracy": round(balanced_accuracy_score(te.crop, pred), 4),
                    "n_classes_evaluated": len(kept),
                    "class_set_restriction": restriction,
                    "test_set_hash": h,
                })
                per_class = f1_score(te.crop, pred, labels=kept, average=None, zero_division=0)
                for crop, f1 in zip(kept, per_class):
                    if crop in WEAK_CLASSES:
                        weak_rows.append({
                            "target_region": args.target, "source_regions": args.source,
                            "model": name, "frac": frac, "seed": seed, "crop": crop,
                            "f1": round(float(f1), 4),
                            "n_test_fields": int((te.crop == crop).sum()),
                        })
        done = [r for r in rows if r["frac"] == frac]
        print(f"  frac {frac}: {done[0]['n_target_train_fields']} calibration fields, "
              f"RF macro F1 {np.mean([r['macro_f1'] for r in done if r['model'] == 'RandomForest']):.3f}")

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    curve = pd.DataFrame(rows)
    if args.append and out.exists():
        curve = pd.concat([pd.read_csv(out), curve], ignore_index=True).drop_duplicates(
            ["target_region", "source_regions", "model", "frac", "seed"], keep="last")
    curve.to_csv(out, index=False)
    print(f"saved {out} ({len(curve)} rows)")

    weak_out = out.with_name("fewshot_weak_classes.csv")
    weak = pd.DataFrame(weak_rows)
    if args.append and weak_out.exists():
        weak = pd.concat([pd.read_csv(weak_out), weak], ignore_index=True).drop_duplicates(
            ["target_region", "source_regions", "model", "frac", "seed", "crop"], keep="last")
    weak.to_csv(weak_out, index=False)
    print(f"saved {weak_out} ({len(weak)} rows)")

    hash_out = out.with_name("test_set_hash.txt")
    lines = {}
    if hash_out.exists():
        for line in hash_out.read_text().splitlines():
            if ": " in line:
                k, v = line.split(": ", 1)
                lines[k] = v
    lines[args.target] = h
    hash_out.write_text("\n".join(f"{k}: {v}" for k, v in sorted(lines.items())) + "\n")
    print(f"saved {hash_out}")


def run_summary(args):
    curve = pd.read_csv(args.curve)
    summary = curve.groupby(["target_region", "source_regions", "model", "featureset", "frac"]).agg(
        macro_f1_mean=("macro_f1", "mean"), macro_f1_std=("macro_f1", "std"),
        balanced_accuracy_mean=("balanced_accuracy", "mean"),
        balanced_accuracy_std=("balanced_accuracy", "std"),
        n_fields_mean=("n_target_train_fields", "mean"),
        n_seeds=("seed", "nunique"),
    ).reset_index().round(4)
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    summary.to_csv(args.out, index=False)
    print(summary.to_string(index=False))
    print(f"saved {args.out}")


def run_plot(args):
    curve = pd.read_csv(args.curve)
    outdir = Path(args.outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    summary = curve.groupby(["target_region", "source_regions", "model", "frac"]).agg(
        m=("macro_f1", "mean"), s=("macro_f1", "std"),
        n=("n_target_train_fields", "mean")).reset_index()
    for (target, source), part in summary.groupby(["target_region", "source_regions"]):
        fig, ax = plt.subplots(figsize=(8, 5.5))
        for model, d in part.groupby("model"):
            d = d.sort_values("frac")
            ax.plot(d.frac, d.m, marker="o", label=model)
            ax.fill_between(d.frac, d.m - d.s, d.m + d.s, alpha=0.2)
        counts = part.drop_duplicates("frac").sort_values("frac")
        ax.set_xticks(counts.frac,
                      [f"{f:.0%}\n({int(round(n))} fields)" for f, n in zip(counts.frac, counts.n)])
        ax.set_xlabel("Fraction of calibration-pool fields labelled (east block)")
        ax.set_ylabel("Macro F1 on held-out west block")
        ax.set_title(f"Few-shot calibration: {source} -> {target} "
                     f"(blocked, RICH, mean +/- std over 10 seeds)")
        ax.set_ylim(0, 1)
        ax.grid(True, linestyle="--", alpha=0.6)
        ax.legend()
        fig.tight_layout()
        fig.savefig(outdir / f"fewshot_{target}.png", dpi=200)
        plt.close(fig)
        print(f"saved {outdir}/fewshot_{target}.png")

    weak = pd.read_csv(args.weak)
    w = weak.groupby(["target_region", "crop", "model", "frac"]).f1.mean().reset_index()
    targets = sorted(w.target_region.unique())
    fig, axes = plt.subplots(1, len(targets), figsize=(5 * len(targets), 4.5), squeeze=False)
    for ax, target in zip(axes[0], targets):
        part = w[w.target_region == target]
        for (crop, model), d in part.groupby(["crop", "model"]):
            d = d.sort_values("frac")
            ax.plot(d.frac, d.f1, marker="o", label=f"{crop} ({model})")
        ax.set_title(f"{target}: weak-class recovery")
        ax.set_xlabel("Fraction labelled")
        ax.set_ylabel("Per-class F1 (mean over seeds)")
        ax.set_ylim(0, 1)
        ax.grid(True, linestyle="--", alpha=0.6)
        ax.legend(fontsize=8)
    fig.tight_layout()
    fig.savefig(outdir / "fewshot_weak_classes.png", dpi=200)
    plt.close(fig)
    print(f"saved {outdir}/fewshot_weak_classes.png")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="mode", required=True)

    s = sub.add_parser("sweep")
    s.add_argument("--features", required=True)
    s.add_argument("--target", required=True)
    s.add_argument("--source", required=True, help="one region or comma list, e.g. ZAN or ZAN,SGZ")
    s.add_argument("--fracs", default="0,0.05,0.10,0.20")
    s.add_argument("--seeds", default="1000-1010")
    s.add_argument("--out", required=True)
    s.add_argument("--append", action="store_true")
    s.set_defaults(fn=run_sweep)

    m = sub.add_parser("summary")
    m.add_argument("--curve", required=True)
    m.add_argument("--out", required=True)
    m.set_defaults(fn=run_summary)

    g = sub.add_parser("plot")
    g.add_argument("--curve", required=True)
    g.add_argument("--weak", required=True)
    g.add_argument("--outdir", default="figures")
    g.set_defaults(fn=run_plot)

    args = p.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
