"""
Stage 2 Diagnostics, Uncertainty Quantification & Explainability:
  1. Split Conformal Prediction Intervals (80% & 90% nominal coverage, verified OOF)
  2. Exact TreeSHAP Explainability (via LightGBM native pred_contrib=True — zero extra deps)
     - Global top-15 feature impact plot + CSV
     - Single-field Urgent alert TreeSHAP waterfall plot
  3. Deep Error & Failure Analysis (by crop, region, season, and gap_days bucket)

Outputs:
  - models/conformal_quantiles.json
  - outputs/tables/forecasting/conformal_coverage.csv
  - outputs/tables/forecasting/shap_global_importance.csv
  - outputs/tables/forecasting/error_analysis.csv
  - outputs/figures/forecasting/conformal_intervals.png
  - outputs/figures/forecasting/shap_global_importance.png
  - outputs/figures/forecasting/shap_urgent_field_waterfall.png
  - outputs/figures/forecasting/error_analysis_breakdown.png
"""
import json
import sys
import warnings
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from src.config import FIGURES_DIR, FORECAST_DATA_DIR, MODELS_DIR, TABLES_DIR
from src.forecasting.train_ndmi_forecaster import STRESS_THRESHOLD, design

warnings.filterwarnings("ignore")


def compute_conformal_intervals(ens_df, out_tables, out_figs):
    """Split Conformal Prediction calibrated on grouped OOF folds (cross-conformal evaluation)."""
    abs_err = np.abs(ens_df["y_true"].values - ens_df["y_pred"].values)
    folds = sorted(ens_df["fold"].unique())

    cov_rows = []
    # Cross-conformal validation: calibrate q on 4 folds, measure coverage on held-out 5th fold
    for alpha, nom in [(0.20, 0.80), (0.10, 0.90)]:
        fold_covs, fold_qs = [], []
        for f in folds:
            cal_err = abs_err[ens_df["fold"].values != f]
            val_err = abs_err[ens_df["fold"].values == f]
            n = len(cal_err)
            level = min(1.0, np.ceil((n + 1) * (1.0 - alpha)) / n)
            q = float(np.quantile(cal_err, level, method="higher"))
            fold_qs.append(q)
            fold_covs.append(float((val_err <= q).mean()))
        cov_rows.append({
            "nominal_coverage": nom,
            "empirical_oof_coverage": round(float(np.mean(fold_covs)), 4),
            "coverage_std": round(float(np.std(fold_covs)), 4),
            "half_width_mean": round(float(np.mean(fold_qs)), 4),
            "full_width_mean": round(float(2 * np.mean(fold_qs)), 4),
        })

    # Per-region 90% conformal quantiles for adaptive deployment intervals
    region_q90 = {}
    for area, g in ens_df.groupby("area"):
        e = np.abs(g["y_true"].values - g["y_pred"].values)
        n = len(e)
        q90 = float(np.quantile(e, min(1.0, np.ceil((n + 1) * 0.90) / n), method="higher"))
        q80 = float(np.quantile(e, min(1.0, np.ceil((n + 1) * 0.80) / n), method="higher"))
        region_q90[area] = {"q80": round(q80, 5), "q90": round(q90, 5), "n_oof": int(n)}

    n_all = len(abs_err)
    quantiles = {
        "protocol": "grouped_5fold_split_conformal",
        "global": {
            "q80": round(float(np.quantile(abs_err, min(1.0, np.ceil((n_all + 1) * 0.80) / n_all), method="higher")), 5),
            "q90": round(float(np.quantile(abs_err, min(1.0, np.ceil((n_all + 1) * 0.90) / n_all), method="higher")), 5),
            "n_oof": int(n_all),
        },
        "by_region": region_q90,
    }
    json.dump(quantiles, open(MODELS_DIR / "conformal_quantiles.json", "w"), indent=2)
    cov_df = pd.DataFrame(cov_rows)
    cov_df.to_csv(out_tables / "conformal_coverage.csv", index=False)

    # Plot sorted sample of 120 predictions with 90% conformal bands
    samp = ens_df.sample(120, random_state=42).sort_values("y_pred").reset_index(drop=True)
    q90_global = quantiles["global"]["q90"]
    x = np.arange(len(samp))
    plt.figure(figsize=(10, 4.5))
    plt.fill_between(x, samp["y_pred"] - q90_global, samp["y_pred"] + q90_global,
                     color="#9ecae1", alpha=0.55, label=f"90% Conformal Interval (±{q90_global:.3f})")
    plt.plot(x, samp["y_pred"], color="#08519c", linewidth=1.8, label="Predicted ΔNDMI")
    inside = np.abs(samp["y_true"] - samp["y_pred"]) <= q90_global
    plt.scatter(x[inside], samp["y_true"][inside], s=14, color="#238b45", alpha=0.8, label="Actual (inside 90% band)")
    plt.scatter(x[~inside], samp["y_true"][~inside], s=22, color="#cb181d", marker="x", label="Actual (outside band)")
    plt.axhline(STRESS_THRESHOLD, color="#636363", linestyle="--", linewidth=1, label="Urgent threshold (-0.10)")
    plt.xlabel("Sampled OOF Field-Pass Observations (sorted by prediction)")
    plt.ylabel("ΔNDMI")
    plt.title(f"Split Conformal 90% Prediction Intervals (Empirical OOF Coverage = {cov_rows[1]['empirical_oof_coverage']:.1%})")
    plt.legend(fontsize=8, loc="upper left")
    plt.grid(alpha=0.25)
    plt.tight_layout()
    plt.savefig(out_figs / "conformal_intervals.png", dpi=150)
    plt.close()
    return cov_df, quantiles


def compute_treeshap_explainability(pairs, bundle, out_tables, out_figs):
    """Exact TreeSHAP values using LightGBM native pred_contrib=True (mathematically identical to TreeExplainer)."""
    cols = bundle["columns"]
    model_l1 = bundle["models"]["lgbm_l1"]

    # Sample 4,000 representative pairs for fast exact global TreeSHAP
    samp = pairs.sample(min(4000, len(pairs)), random_state=42).reset_index(drop=True)
    X_samp = design(samp, "past-only").reindex(columns=cols, fill_value=0)
    contrib = model_l1.predict(X_samp, pred_contrib=True)  # shape (N, M+1); last col = base value
    shap_vals = contrib[:, :-1]
    base_val = float(contrib[0, -1])

    mean_abs = np.abs(shap_vals).mean(axis=0)
    mean_signed = shap_vals.mean(axis=0)
    imp_df = pd.DataFrame({
        "feature": cols,
        "mean_abs_shap": mean_abs,
        "mean_signed_shap": mean_signed,
    }).sort_values("mean_abs_shap", ascending=False).reset_index(drop=True)
    imp_df.to_csv(out_tables / "shap_global_importance.csv", index=False)

    # Global Top-15 TreeSHAP bar chart
    top15 = imp_df.head(15).iloc[::-1]
    plt.figure(figsize=(9, 5.5))
    colors = ["#d95f02" if v < 0 else "#1b9e77" for v in top15["mean_signed_shap"]]
    plt.barh(top15["feature"], top15["mean_abs_shap"], color=colors, alpha=0.88)
    plt.xlabel("Mean |TreeSHAP value| (impact on predicted ΔNDMI)")
    plt.title("Global TreeSHAP Feature Importance — Top 15 Physical Drivers (Stage 2 LightGBM-L1)")
    plt.grid(axis="x", alpha=0.3)
    plt.tight_layout()
    plt.savefig(out_figs / "shap_global_importance.png", dpi=150)
    plt.close()

    # Single-field Urgent example waterfall plot
    preds = model_l1.predict(X_samp)
    urgent_idx = int(np.argmin(np.abs(preds - (-0.13))))  # representative clear urgent drying case
    row_shap = shap_vals[urgent_idx]
    row_meta = samp.iloc[urgent_idx]
    order = np.argsort(np.abs(row_shap))[::-1][:10]
    top_feats = [f"{cols[i]} = {X_samp.iloc[urgent_idx, i]:.3f}" for i in order][::-1]
    top_vals = [float(row_shap[i]) for i in order][::-1]

    plt.figure(figsize=(9.5, 5))
    bar_colors = ["#cb181d" if v < 0 else "#2b8cbe" for v in top_vals]
    plt.barh(top_feats, top_vals, color=bar_colors, alpha=0.9)
    plt.axvline(0, color="black", linewidth=0.8)
    plt.xlabel("TreeSHAP Contribution to ΔNDMI (Red = Drives Drying / Alert, Blue = Buffering)")
    plt.title(
        f"Local TreeSHAP Explanation — Urgent Field #{row_meta['location_id']} "
        f"({row_meta['area']}, {row_meta['crop']}, {str(row_meta['date_t'])[:10]})\n"
        f"Base={base_val:+.3f} -> Predicted ΔNDMI={preds[urgent_idx]:+.3f} (Actual={row_meta['d_ndmi']:+.3f})"
    )
    plt.grid(axis="x", alpha=0.3)
    plt.tight_layout()
    plt.savefig(out_figs / "shap_urgent_field_waterfall.png", dpi=150)
    plt.close()
    return imp_df


def compute_error_analysis(ens_df, pairs, out_tables, out_figs):
    """Granular error breakdown by crop, region, season, and gap_days bucket."""
    merged = ens_df.merge(
        pairs[["location_id", "date_t", "date_t1", "gap_days"]],
        on=["location_id", "date_t", "date_t1"],
        how="left",
    )
    merged["abs_err"] = np.abs(merged["y_true"] - merged["y_pred"])
    merged["sq_err"] = (merged["y_true"] - merged["y_pred"]) ** 2
    merged["resid"] = merged["y_pred"] - merged["y_true"]
    merged["gap_bucket"] = pd.cut(merged["gap_days"], bins=[0, 7, 14, 21, 35], labels=["3-7d", "8-14d", "15-21d", "22-30d"])

    rows = []
    for dim, col in [("crop", "crop"), ("region", "area"), ("season", "season"), ("gap_bucket", "gap_bucket")]:
        for val, g in merged.groupby(col, observed=True):
            true_ev = g["y_true"] < STRESS_THRESHOLD
            alert_ev = g["p_stress"] >= 0.40
            tp = int((alert_ev & true_ev).sum())
            fp = int((alert_ev & ~true_ev).sum())
            fn = int((~alert_ev & true_ev).sum())
            prec = tp / (tp + fp) if (tp + fp) else 0.0
            rec = tp / (tp + fn) if (tp + fn) else 0.0
            f1 = 2 * prec * rec / (prec + rec) if (prec + rec) else 0.0
            mae = float(g["abs_err"].mean())
            persist = float(np.abs(g["y_true"]).mean())
            rows.append({
                "dimension": dim,
                "group": str(val),
                "n": int(len(g)),
                "mae": round(mae, 4),
                "rmse": round(float(np.sqrt(g["sq_err"].mean())), 4),
                "bias": round(float(g["resid"].mean()), 4),
                "skill_vs_persistence": round(1.0 - mae / persist if persist else 0.0, 4),
                "event_precision": round(prec, 4),
                "event_recall": round(rec, 4),
                "event_f1": round(f1, 4),
            })
    err_df = pd.DataFrame(rows)
    err_df.to_csv(out_tables / "error_analysis.csv", index=False)

    # 2x2 visual breakdown
    fig, axes = plt.subplots(1, 3, figsize=(14, 4.2))
    for ax, (dim, title) in zip(axes, [
        ("crop", "MAE & Event F1 by Crop"),
        ("gap_bucket", "MAE & Event F1 by Pass Gap (days)"),
        ("region", "MAE & Event F1 by Region"),
    ]):
        sub = err_df[err_df["dimension"] == dim]
        x = np.arange(len(sub))
        ax.bar(x - 0.18, sub["mae"], width=0.35, color="#3182bd", label="MAE")
        ax2 = ax.twinx()
        ax2.plot(x + 0.18, sub["event_f1"], "o-", color="#e6550d", linewidth=2, label="Event F1 (p>=0.40)")
        ax.set_xticks(x)
        ax.set_xticklabels(sub["group"], rotation=25, ha="right", fontsize=8)
        ax.set_ylabel("MAE (ΔNDMI)", color="#3182bd")
        ax2.set_ylabel("Event F1", color="#e6550d")
        ax2.set_ylim(0.3, 0.9)
        ax.set_title(title)
        ax.grid(axis="y", alpha=0.25)
    fig.suptitle("Stage 2 Error & Failure Analysis (Grouped OOF, Past-Only Ensemble)", fontsize=12)
    fig.tight_layout()
    fig.savefig(out_figs / "error_analysis_breakdown.png", dpi=150)
    plt.close(fig)
    return err_df


if __name__ == "__main__":
    out_tables = TABLES_DIR / "forecasting"
    out_figs = FIGURES_DIR / "forecasting"
    out_tables.mkdir(parents=True, exist_ok=True)
    out_figs.mkdir(parents=True, exist_ok=True)

    pairs = pd.read_csv(FORECAST_DATA_DIR / "stress_pairs.csv", parse_dates=["date_t", "date_t1"])
    preds = pd.read_csv(out_tables / "predictions_forecast.csv", parse_dates=["date_t", "date_t1"])
    ens_df = preds[preds["model"] == "ensemble_past"].copy()
    bundle = joblib.load(MODELS_DIR / "forecast_model.joblib")

    print("1) Computing Split Conformal Prediction Intervals...")
    cov_df, quantiles = compute_conformal_intervals(ens_df, out_tables, out_figs)
    print(cov_df.to_string(index=False))
    print("Saved models/conformal_quantiles.json -> global q90 =", quantiles["global"]["q90"])

    print("\n2) Computing Exact TreeSHAP Explainability...")
    imp_df = compute_treeshap_explainability(pairs, bundle, out_tables, out_figs)
    print("Top 10 TreeSHAP drivers:")
    print(imp_df.head(10).round(5).to_string(index=False))

    print("\n3) Computing Deep Error & Failure Analysis...")
    err_df = compute_error_analysis(ens_df, pairs, out_tables, out_figs)
    print(err_df.to_string(index=False))
    print("\nAll diagnostic tables and figures saved successfully.")
