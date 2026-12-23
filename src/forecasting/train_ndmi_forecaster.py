"""
Task 9 (Upgraded): ΔNDMI forecasting ensemble + dedicated sharp-drying event classifier
+ honest grouped OOF predicted-crop gap check + causal harvest guard.
Strictly PAST-ONLY deployed (zero future leakage).
"""
import json
import os
import sys
import warnings
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from lightgbm import LGBMClassifier, LGBMRegressor
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.metrics import f1_score
from sklearn.model_selection import GroupKFold, StratifiedKFold

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from src.config import (
    FIGURES_DIR,
    FORECAST_DATA_DIR,
    MODELS_DIR,
    PROCESSED_DATA_DIR,
    REPORTS_DIR,
    TABLES_DIR,
)

warnings.filterwarnings("ignore")

NUM_BASE = [
    "gap_days", "month_t", "d_ndvi_1", "d_ndmi_1",
    "ndvi_lag0", "ndvi_lag1", "ndvi_lag2",
    "ndmi_lag0", "ndmi_lag1", "ndmi_lag2",
    "msi_lag0", "msi_lag1", "msi_lag2",
    "past_et0", "past_tmax", "past_precip",
]
NUM_ENRICHED = NUM_BASE + [
    "ndre_lag0", "ndre_lag1", "d_ndre_1",
    "prev_gap_days", "d_ndmi_rate", "d_ndvi_rate", "dd_ndmi",
    "doy_t", "sin_doy", "cos_doy", "obs_idx", "days_since_start",
    "ndvi_cummax", "ndvi_ratio_peak", "ndmi_cummax", "ndmi_drop_from_peak",
    "days_since_ndvi_peak",
    "ndmi_minus_ndvi", "ndmi_to_ndvi_ratio",
    "past_water_balance", "expected_et0_over_gap", "tmax_x_gap",
]
FUT = ["fut_et0", "fut_tmax", "fut_precip"]
CATS = ["area", "season", "crop"]
STRESS_THRESHOLD = -0.10


def design(df, featureset="past-only", crop_override=None):
    d = df.copy()
    if crop_override is not None:
        d["crop"] = crop_override
    cols = [c for c in NUM_ENRICHED if c in d.columns]
    if featureset == "future":
        cols = cols + FUT
    return pd.get_dummies(d[cols + CATS], columns=CATS, dtype=float)


def make_regressors():
    return {
        "lgbm_l2": LGBMRegressor(
            objective="regression", n_estimators=650, learning_rate=0.04,
            num_leaves=63, min_child_samples=25, subsample=0.8, subsample_freq=1,
            colsample_bytree=0.8, reg_alpha=0.5, reg_lambda=2.0,
            random_state=42, n_jobs=1, verbose=-1,
        ),
        "lgbm_l1": LGBMRegressor(
            objective="regression_l1", n_estimators=650, learning_rate=0.04,
            num_leaves=63, min_child_samples=25, subsample=0.8, subsample_freq=1,
            colsample_bytree=0.8, reg_alpha=0.5, reg_lambda=2.0,
            random_state=42, n_jobs=1, verbose=-1,
        ),
        "hist_gb_l1": HistGradientBoostingRegressor(
            loss="absolute_error", max_iter=400, learning_rate=0.05,
            max_leaf_nodes=63, min_samples_leaf=25, l2_regularization=1.0,
            random_state=42,
        ),
    }


def make_event_classifier():
    return LGBMClassifier(
        n_estimators=500, learning_rate=0.04, num_leaves=47,
        min_child_samples=30, subsample=0.8, subsample_freq=1,
        colsample_bytree=0.8, reg_alpha=0.5, reg_lambda=2.0,
        random_state=42, n_jobs=1, verbose=-1,
    )


def metrics(y, p):
    y, p = np.asarray(y, float), np.asarray(p, float)
    mae = float(np.mean(np.abs(y - p)))
    rmse = float(np.sqrt(np.mean((y - p) ** 2)))
    bias = float(np.mean(p - y))
    r2 = float(1.0 - np.sum((y - p) ** 2) / np.sum((y - y.mean()) ** 2))
    skill = float(1.0 - mae / np.mean(np.abs(y)))
    return dict(mae=mae, rmse=rmse, bias=bias, r2=r2, skill_vs_persistence=skill, n=len(y))


def causal_harvest_guard_mask(df):
    """Strictly causal (past-only, <= t) senescence/post-harvest guard.
    Triggers only when the field has ALREADY peaked strongly and is clearly senescing/bare."""
    return (
        (df["ndvi_cummax"] >= 0.45)
        & (df["ndvi_ratio_peak"] < 0.62)
        & (df["d_ndvi_1"] < -0.12)
        & (df["days_since_ndvi_peak"] >= 20)
    ).fillna(False).values


def event_stats(alert, true):
    tp = int((alert & true).sum())
    fp = int((alert & ~true).sum())
    fn = int((~alert & true).sum())
    prec = tp / (tp + fp) if (tp + fp) else 0.0
    rec = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = 2 * prec * rec / (prec + rec) if (prec + rec) else 0.0
    return dict(
        hits=tp, misses=fn, false_alarms=fp,
        precision=round(prec, 4), recall=round(rec, 4), f1=round(f1, 4),
        base_rate=round(float(true.mean()), 4), n=len(true),
    )


def run_split(pairs, split, featureset, results, preds_out):
    if split == "grouped":
        folds = list(GroupKFold(5).split(pairs, groups=pairs.location_id))
    elif split == "spatial":
        tr = np.where(pairs.block == "west")[0]
        te = np.where(pairs.block == "east")[0]
        folds = [(tr, te)]
    elif split == "inseason":
        pairs = pairs.sort_values("date_t").reset_index(drop=True)
        cut = int(len(pairs) * 0.7)
        folds = [(np.arange(cut), np.arange(cut, len(pairs)))]

    for fold, (tr, te) in enumerate(folds):
        if split != "inseason":
            assert not set(pairs.location_id.iloc[tr]) & set(pairs.location_id.iloc[te])
        train, test = pairs.iloc[tr], pairs.iloc[te]
        Xtr = design(train, featureset)
        Xte = design(test, featureset).reindex(columns=Xtr.columns, fill_value=0)

        fold_preds = {}
        for name, model in make_regressors().items():
            model.fit(Xtr, train.d_ndmi)
            p = model.predict(Xte)
            fold_preds[name] = p
            for region, mask in [("ALL", np.ones(len(test), bool))] + [
                (a, (test.area == a).values) for a in sorted(test.area.unique())
            ]:
                if mask.sum() >= 10:
                    results.append(dict(
                        model=name, featureset=featureset, split=split, fold=fold,
                        region=region, **metrics(test.d_ndmi.values[mask], p[mask]),
                    ))

        # Weighted ensemble: 0.45 LGBM-L1 + 0.35 LGBM-L2 + 0.20 HistGB-L1
        p_ens = 0.45 * fold_preds["lgbm_l1"] + 0.35 * fold_preds["lgbm_l2"] + 0.20 * fold_preds["hist_gb_l1"]
        for region, mask in [("ALL", np.ones(len(test), bool))] + [
            (a, (test.area == a).values) for a in sorted(test.area.unique())
        ]:
            if mask.sum() >= 10:
                results.append(dict(
                    model="ensemble_past", featureset=featureset, split=split, fold=fold,
                    region=region, **metrics(test.d_ndmi.values[mask], p_ens[mask]),
                ))

        if split == "grouped" and featureset == "past-only":
            # Dedicated sharp-drying probability classifier (strictly same fold, zero leakage)
            clf = make_event_classifier()
            clf.fit(Xtr, (train.d_ndmi < STRESS_THRESHOLD).astype(int))
            p_stress = clf.predict_proba(Xte)[:, 1]
            c_guard = causal_harvest_guard_mask(test)

            for mname, pred_vals in [("lgbm_l1", fold_preds["lgbm_l1"]),
                                     ("lgbm_l2", fold_preds["lgbm_l2"]),
                                     ("ensemble_past", p_ens)]:
                preds_out.append(pd.DataFrame(dict(
                    location_id=test.location_id.values,
                    date_t=test.date_t.values,
                    date_t1=test.date_t1.values,
                    y_true=test.d_ndmi.values,
                    y_pred=pred_vals,
                    p_stress=p_stress,
                    model=mname,
                    featureset=featureset,
                    split=split,
                    fold=fold,
                    area=test.area.values,
                    season=test.season.values,
                    crop=test.crop.values,
                    harvest_flag_legacy=test.harvest_flag.values,
                    harvest_guard_causal=c_guard,
                )))


def honest_stage1_oof_and_gap(pairs, final_models, X_cols, out_tables, out_cls_tables):
    """Honest 5-fold OOF Stage-1 crop classifier -> confidence_reliability.csv + honest Stage-2 gap check."""
    feats = pd.read_csv(PROCESSED_DATA_DIR / "features_2024.csv")
    feats["is_summer"] = (feats["season"] == "summer").astype(float)
    fcols = [c for c in feats.columns if c not in ["location_id", "area", "block", "season", "crop", "n_dates"]]

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    oof_pred = np.empty(len(feats), dtype=object)
    oof_conf = np.zeros(len(feats), dtype=float)

    for tr, te in skf.split(feats, feats.crop):
        clf = HistGradientBoostingClassifier(
            max_iter=300, learning_rate=0.05, max_leaf_nodes=31,
            min_samples_leaf=15, l2_regularization=1.0, random_state=42,
        )
        clf.fit(feats.iloc[tr][fcols], feats.iloc[tr].crop)
        probs = clf.predict_proba(feats.iloc[te][fcols])
        idx = np.argmax(probs, axis=1)
        oof_pred[te] = clf.classes_[idx]
        oof_conf[te] = probs[np.arange(len(te)), idx]

    oof_acc = float((oof_pred == feats.crop.values).mean())
    oof_f1 = float(f1_score(feats.crop.values, oof_pred, average="macro"))

    # Confidence reliability table (data-driven CONFIDENCE_CUT)
    rel_df = pd.DataFrame({
        "location_id": feats.location_id,
        "area": feats.area,
        "season": feats.season,
        "true_crop": feats.crop,
        "pred_crop": oof_pred,
        "confidence": oof_conf,
        "correct": (oof_pred == feats.crop.values).astype(int),
    })
    bins = [0.0, 0.50, 0.60, 0.70, 0.80, 0.90, 1.01]
    rel_df["conf_bin"] = pd.cut(rel_df.confidence, bins=bins, right=False)
    rel_summary = rel_df.groupby("conf_bin", observed=False).agg(
        n_fields=("correct", "count"),
        accuracy=("correct", "mean"),
        mean_conf=("confidence", "mean"),
    ).reset_index()
    rel_summary.to_csv(out_cls_tables / "confidence_reliability.csv", index=False)
    rel_df.drop(columns=["conf_bin"]).to_csv(out_cls_tables / "stage1_oof_predictions.csv", index=False)

    # Fit final Stage-1 crop model on all 2024 fields
    final_clf = HistGradientBoostingClassifier(
        max_iter=300, learning_rate=0.05, max_leaf_nodes=31,
        min_samples_leaf=15, l2_regularization=1.0, random_state=42,
    )
    final_clf.fit(feats[fcols], feats.crop)
    joblib.dump({"model": final_clf, "columns": fcols, "model_name": "HistGradientBoosting"},
                MODELS_DIR / "crop_model.joblib")

    # Honest grouped Stage-2 gap check: compare OOF Stage-2 predictions with TRUE crop vs OOF PREDICTED crop
    crop_map = dict(zip(feats.location_id, oof_pred))
    gkf = GroupKFold(5)
    y_true_all, p_true_crop_all, p_pred_crop_all = [], [], []
    for tr, te in gkf.split(pairs, groups=pairs.location_id):
        train, test = pairs.iloc[tr], pairs.iloc[te]
        Xtr = design(train, "past-only")
        Xte_true = design(test, "past-only").reindex(columns=Xtr.columns, fill_value=0)
        Xte_pred = design(test, "past-only", crop_override=test.location_id.map(crop_map)).reindex(columns=Xtr.columns, fill_value=0)
        m = make_regressors()["lgbm_l1"]
        m.fit(Xtr, train.d_ndmi)
        y_true_all.append(test.d_ndmi.values)
        p_true_crop_all.append(m.predict(Xte_true))
        p_pred_crop_all.append(m.predict(Xte_pred))

    y_all = np.concatenate(y_true_all)
    pt_all = np.concatenate(p_true_crop_all)
    pp_all = np.concatenate(p_pred_crop_all)
    mae_true = float(np.mean(np.abs(y_all - pt_all)))
    mae_pred = float(np.mean(np.abs(y_all - pp_all)))
    alert_agree = float(((pt_all < STRESS_THRESHOLD) == (pp_all < STRESS_THRESHOLD)).mean())

    gap = dict(
        protocol="honest_5fold_grouped_oof",
        stage1_model="HistGradientBoosting",
        stage1_oof_accuracy=round(oof_acc, 4),
        stage1_oof_macro_f1=round(oof_f1, 4),
        mae_true_crop_oof=round(mae_true, 5),
        mae_predicted_crop_oof=round(mae_pred, 5),
        mae_gap=round(mae_pred - mae_true, 5),
        alert_agreement_at_neg010=round(alert_agree, 4),
    )
    json.dump(gap, open(out_tables / "predicted_crop_gap.json", "w"), indent=2)
    return gap, rel_summary


if __name__ == "__main__":
    out_tables = TABLES_DIR / "forecasting"
    out_cls_tables = TABLES_DIR / "classification"
    out_figs = FIGURES_DIR / "forecasting"
    for d in (out_tables, out_cls_tables, out_figs, MODELS_DIR, REPORTS_DIR / "task10"):
        d.mkdir(parents=True, exist_ok=True)

    pairs = pd.read_csv(FORECAST_DATA_DIR / "stress_pairs.csv", parse_dates=["date_t", "date_t1"])
    pairs23 = pd.read_csv(FORECAST_DATA_DIR / "stress_pairs_2023.csv", parse_dates=["date_t", "date_t1"])
    print(f"Loaded {len(pairs)} 2024 pairs and {len(pairs23)} 2023 pairs ({len(NUM_ENRICHED)} causal features).")

    results, preds = [], []
    for split in ["grouped", "spatial", "inseason"]:
        print(f"Running split: {split} (past-only)...")
        run_split(pairs, split, "past-only", results, preds)
    print("Running split: grouped (future-weather ablation)...")
    run_split(pairs, "grouped", "future", results, [])

    res = pd.DataFrame(results)
    res.to_csv(out_tables / "results_forecast.csv", index=False)
    print("\n=== STAGE 2 FORECASTING SUMMARY (ALL REGIONS) ===")
    print(res[res.region == "ALL"].groupby(["model", "featureset", "split"])[["mae", "r2", "skill_vs_persistence"]].mean().round(4))

    pred = pd.concat(preds, ignore_index=True)
    pred.to_csv(out_tables / "predictions_forecast.csv", index=False)

    # Event evaluation: Regression threshold vs Dedicated Event Classifier vs Causal Harvest Guard
    ev = []
    ens_g = pred[pred.model == "ensemble_past"]
    true_ev = ens_g.y_true < STRESS_THRESHOLD
    for label, alert in [
        ("ensemble_reg_raw (y_pred < -0.10)", ens_g.y_pred < STRESS_THRESHOLD),
        ("ensemble_reg + legacy_harvest_guard (leaky)", (ens_g.y_pred < STRESS_THRESHOLD) & ~ens_g.harvest_flag_legacy.astype(bool)),
        ("ensemble_reg + causal_harvest_guard", (ens_g.y_pred < STRESS_THRESHOLD) & ~ens_g.harvest_guard_causal.astype(bool)),
        ("event_clf (p >= 0.45)", ens_g.p_stress >= 0.45),
        ("event_clf (p >= 0.40)", ens_g.p_stress >= 0.40),
        ("event_clf (p >= 0.35)", ens_g.p_stress >= 0.35),
        ("event_clf (p >= 0.40) + causal_harvest_guard", (ens_g.p_stress >= 0.40) & ~ens_g.harvest_guard_causal.astype(bool)),
        ("hybrid (y_pred < -0.10 OR p >= 0.45) + causal_guard", ((ens_g.y_pred < STRESS_THRESHOLD) | (ens_g.p_stress >= 0.45)) & ~ens_g.harvest_guard_causal.astype(bool)),
    ]:
        ev.append(dict(strategy=label, **event_stats(alert.values, true_ev.values)))
    ev_df = pd.DataFrame(ev)
    ev_df.to_csv(out_tables / "results_events.csv", index=False)
    print("\n=== EVENT DETECTION AT -0.10 (GROUPED OOF) ===")
    print(ev_df[["strategy", "precision", "recall", "f1", "hits", "false_alarms"]].to_string(index=False))

    # Cross-year per region (2024 summer -> 2023 summer)
    cy = []
    for region in ["SGZ", "MLL"]:
        train = pairs[(pairs.area == region) & (pairs.season == "summer")]
        test = pairs23[pairs23.area == region]
        Xtr = design(train, "past-only")
        Xte = design(test, "past-only").reindex(columns=Xtr.columns, fill_value=0)
        p_map = {}
        for name, model in make_regressors().items():
            model.fit(Xtr, train.d_ndmi)
            p_map[name] = model.predict(Xte)
            cy.append(dict(model=name, region=region, protocol="cross_year_2024_to_2023",
                           **metrics(test.d_ndmi, p_map[name])))
        p_ens = 0.45 * p_map["lgbm_l1"] + 0.35 * p_map["lgbm_l2"] + 0.20 * p_map["hist_gb_l1"]
        cy.append(dict(model="ensemble_past", region=region, protocol="cross_year_2024_to_2023",
                       **metrics(test.d_ndmi, p_ens)))
    cy_df = pd.DataFrame(cy)
    cy_df.to_csv(out_tables / "results_cropyear.csv", index=False)
    print("\n=== CROSS-YEAR 2024 -> 2023 (SUMMER) ===")
    print(cy_df[["model", "region", "mae", "r2", "skill_vs_persistence"]].round(4).to_string(index=False))

    # Fit final deployed models on all 2024 past-only data
    X_full = design(pairs, "past-only")
    final_regs = {}
    for name, model in make_regressors().items():
        model.fit(X_full, pairs.d_ndmi)
        final_regs[name] = model
    final_event_clf = make_event_classifier()
    final_event_clf.fit(X_full, (pairs.d_ndmi < STRESS_THRESHOLD).astype(int))
    joblib.dump({
        "models": final_regs,
        "weights": {"lgbm_l1": 0.45, "lgbm_l2": 0.35, "hist_gb_l1": 0.20},
        "event_clf": final_event_clf,
        "event_prob_threshold": 0.40,
        "columns": list(X_full.columns),
        "features": NUM_ENRICHED,
        "cats": CATS,
        "model_name": "ensemble_past",
    }, MODELS_DIR / "forecast_model.joblib")
    print(f"\nSaved upgraded forecast bundle -> {MODELS_DIR / 'forecast_model.joblib'}")

    # Honest OOF predicted-crop gap check + confidence reliability
    print("\nRunning honest 5-fold grouped Stage-1 OOF & Stage-2 gap check...")
    gap, rel_summary = honest_stage1_oof_and_gap(pairs, final_regs, list(X_full.columns), out_tables, out_cls_tables)
    print("HONEST GAP CHECK:", gap)
    print("CONFIDENCE RELIABILITY:\n", rel_summary.round(4).to_string(index=False))

    # Updated figures
    g = ens_g.sample(min(8000, len(ens_g)), random_state=1)
    plt.figure(figsize=(6, 6))
    plt.scatter(g.y_true, g.y_pred, s=3, alpha=0.3)
    plt.plot([-0.4, 0.4], [-0.4, 0.4], "r--")
    plt.xlabel("Actual ΔNDMI")
    plt.ylabel("Predicted ΔNDMI")
    plt.title("Predicted vs Actual (Upgraded Past-Only Ensemble, Grouped OOF)")
    plt.tight_layout()
    plt.savefig(out_figs / "predicted_vs_actual.png", dpi=150)
    plt.close()

    ens_g.assign(resid=ens_g.y_pred - ens_g.y_true).groupby("crop").resid.mean().plot(kind="bar", figsize=(8, 4))
    plt.ylabel("Mean residual")
    plt.title("Residual bias by crop (Upgraded Ensemble)")
    plt.tight_layout()
    plt.savefig(out_figs / "residuals_by_crop.png", dpi=150)
    plt.close()

    bins = pd.cut(g.y_pred, [-1, -0.15, -0.12, -0.10, -0.08, -0.05, 0, 1])
    cal = g.groupby(bins, observed=True).apply(lambda d: pd.Series({"pred": d.y_pred.mean(), "actual": d.y_true.mean()}))
    cal.plot(marker="o", figsize=(7, 4))
    plt.title("Alert calibration (Upgraded Ensemble)")
    plt.tight_layout()
    plt.savefig(out_figs / "alert_calibration.png", dpi=150)
    plt.close()
    print("All figures saved.")
