"""
End-to-End Inference CLI for 'When Will the Field Get Thirsty?'.

Runs the complete Stage 1 -> Stage 2 -> Event Classifier -> Conformal Interval ->
Days-to-Thirst Curve -> Causal Harvest Guard -> TreeSHAP Drivers -> FAO-56 Advisory pipeline.

Commands:
  python src/predict.py field --field-id 100 [--area-m2 4200 --pump-inch 4 --method flood --plot]
  python src/predict.py rank  --region ALL --top 20 [--out outputs/tables/forecasting/priority_ranking.csv]
"""
import argparse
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

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from src.config import FIGURES_DIR, FORECAST_DATA_DIR, MODELS_DIR, PROCESSED_DATA_DIR, TABLES_DIR
from src.forecasting.alerting_engine import (
    MILD_DROP_THRESHOLD,
    SHARP_DRYING_THRESHOLD,
    estimate_advisory_minutes,
    generate_field_alert,
    is_causal_harvest_stage,
)
from src.forecasting.train_ndmi_forecaster import design

warnings.filterwarnings("ignore")

HORIZONS_DAYS = [5, 8, 10, 12, 15, 18, 21, 25]


def load_artifacts():
    crop_bundle = joblib.load(MODELS_DIR / "crop_model.joblib")
    fc_bundle = joblib.load(MODELS_DIR / "forecast_model.joblib")
    conf_path = MODELS_DIR / "conformal_quantiles.json"
    if conf_path.exists():
        with open(conf_path, encoding="utf-8") as f:
            conformal = json.load(f)
    else:
        conformal = None
    return crop_bundle, fc_bundle, conformal


def ensemble_predict(fc_bundle, X):
    weights = fc_bundle["weights"]
    pred = np.zeros(len(X), dtype=float)
    for name, w in weights.items():
        pred += w * fc_bundle["models"][name].predict(X)
    p_stress = fc_bundle["event_clf"].predict_proba(X)[:, 1]
    return pred, p_stress


def predict_stage1_crop(crop_bundle, feat_row):
    row = feat_row.copy()
    row["is_summer"] = 1.0 if row["season"] == "summer" else 0.0
    cols = crop_bundle["columns"]
    X = pd.DataFrame([row[cols]])
    clf = crop_bundle["model"]
    probs = clf.predict_proba(X)[0]
    idx = int(np.argmax(probs))
    return str(clf.classes_[idx]), float(probs[idx])


def estimate_days_to_thirst(fc_bundle, pair_row, predicted_crop, horizons=HORIZONS_DAYS):
    """Evaluate predicted ΔNDMI and P(sharp drying) across future pass horizons (5..25 days)."""
    rows = []
    for h in horizons:
        r = pair_row.copy()
        r["gap_days"] = h
        if pd.notna(r.get("past_et0")):
            r["expected_et0_over_gap"] = (float(r["past_et0"]) / 12.0) * h
        if pd.notna(r.get("past_tmax")):
            r["tmax_x_gap"] = float(r["past_tmax"]) * h
        r["crop"] = predicted_crop
        rows.append(r)

    df_h = pd.DataFrame(rows)
    X_h = design(df_h, "past-only").reindex(columns=fc_bundle["columns"], fill_value=0)
    pred_d, p_stress = ensemble_predict(fc_bundle, X_h)

    curve = []
    days_to_monitor = None
    days_to_urgent = None
    for h, d_hat, ps in zip(horizons, pred_d, p_stress):
        if days_to_monitor is None and d_hat < MILD_DROP_THRESHOLD:
            days_to_monitor = int(h)
        if days_to_urgent is None and (d_hat < SHARP_DRYING_THRESHOLD or ps >= 0.45):
            days_to_urgent = int(h)
        curve.append({
            "horizon_days": int(h),
            "pred_d_ndmi": round(float(d_hat), 4),
            "pred_ndmi": round(float(pair_row["ndmi_t"]) + float(d_hat), 4),
            "p_stress": round(float(ps), 4),
        })
    return {
        "days_to_monitor": days_to_monitor,
        "days_to_urgent": days_to_urgent,
        "curve": curve,
    }


def local_treeshap_drivers(fc_bundle, X_row, top_k=5):
    """Exact local TreeSHAP top-k drivers for a single field pass."""
    cols = fc_bundle["columns"]
    contrib = fc_bundle["models"]["lgbm_l1"].predict(X_row, pred_contrib=True)[0, :-1]
    order = np.argsort(np.abs(contrib))[::-1][:top_k]
    return [
        {
            "feature": cols[i],
            "value": round(float(X_row.iloc[0, i]), 4),
            "shap_impact": round(float(contrib[i]), 4),
        }
        for i in order
    ]


def predict_field(field_id, area_m2=4200.0, pump_inch=4, method="flood", plot_path=None):
    crop_bundle, fc_bundle, conformal = load_artifacts()
    feats = pd.read_csv(PROCESSED_DATA_DIR / "features_2024.csv")
    pairs = pd.read_csv(FORECAST_DATA_DIR / "stress_pairs.csv", parse_dates=["date_t", "date_t1"])

    f_match = feats[feats["location_id"] == field_id]
    p_match = pairs[pairs["location_id"] == field_id].sort_values("date_t")
    if f_match.empty or p_match.empty:
        raise SystemExit(f"Field location_id={field_id} not found in 2024 dataset.")

    feat_row = f_match.iloc[0]
    pair_row = p_match.iloc[-1]  # most recent observation pass

    # Stage 1: Crop classification
    pred_crop, crop_conf = predict_stage1_crop(crop_bundle, feat_row)

    # Stage 2: Forecast + Event Probability + Conformal 90% Interval
    row_df = pd.DataFrame([pair_row])
    X = design(row_df, "past-only", crop_override=pd.Series([pred_crop], index=row_df.index)).reindex(
        columns=fc_bundle["columns"], fill_value=0
    )
    pred_d, p_stress = ensemble_predict(fc_bundle, X)
    pred_d_val, p_stress_val = float(pred_d[0]), float(p_stress[0])

    q90 = conformal["by_region"].get(str(pair_row["area"]), conformal["global"])["q90"] if conformal else 0.0864
    ci90 = [round(pred_d_val - q90, 4), round(pred_d_val + q90, 4)]

    # Causal Harvest Guard
    harvest_guarded = is_causal_harvest_stage(
        pair_row.get("ndvi_cummax"),
        pair_row.get("ndvi_ratio_peak"),
        pair_row.get("d_ndvi_1"),
        pair_row.get("days_since_ndvi_peak"),
    )

    alert = generate_field_alert(
        predicted_crop=pred_crop,
        crop_confidence=round(crop_conf, 4),
        pred_d_ndmi=pred_d_val,
        ndmi_t=float(pair_row["ndmi_t"]),
        p_stress=p_stress_val,
        causal_harvest_guard=harvest_guarded,
    )

    # Days-to-Thirst trajectory
    dtt = estimate_days_to_thirst(fc_bundle, pair_row, pred_crop)

    # Local TreeSHAP drivers
    drivers = local_treeshap_drivers(fc_bundle, X, top_k=5)

    # FAO-56 Advisory arithmetic (using daily mean ET0 from past 12 days)
    daily_et0 = float(pair_row["past_et0"]) / 12.0 if pd.notna(pair_row.get("past_et0")) else 5.0
    daily_precip = float(pair_row["past_precip"]) / 12.0 if pd.notna(pair_row.get("past_precip")) else 0.0
    advisory = estimate_advisory_minutes(area_m2, pred_crop, daily_et0, daily_precip, pump_inch, method)

    if plot_path:
        cdf = pd.DataFrame(dtt["curve"])
        plt.figure(figsize=(7.5, 4.2))
        plt.fill_between(cdf["horizon_days"], cdf["pred_d_ndmi"] - q90, cdf["pred_d_ndmi"] + q90,
                         color="#bdd7e7", alpha=0.5, label=f"90% Conformal Band (±{q90:.3f})")
        plt.plot(cdf["horizon_days"], cdf["pred_d_ndmi"], "o-", color="#08519c", linewidth=2, label="Predicted ΔNDMI")
        plt.axhline(MILD_DROP_THRESHOLD, color="#fe9929", linestyle="--", label="Monitor (-0.05)")
        plt.axhline(SHARP_DRYING_THRESHOLD, color="#cb181d", linestyle="--", label="Urgent (-0.10)")
        plt.xlabel("Forecast Horizon (days from last Sentinel-2 pass)")
        plt.ylabel("Predicted ΔNDMI")
        plt.title(
            f"Days-to-Thirst Curve — Field #{field_id} ({pair_row['area']}, {pred_crop}, {str(pair_row['date_t'])[:10]})\n"
            f"Days to Monitor: {dtt['days_to_monitor']} | Days to Urgent: {dtt['days_to_urgent']}"
        )
        plt.legend(fontsize=8)
        plt.grid(alpha=0.3)
        plt.tight_layout()
        Path(plot_path).parent.mkdir(parents=True, exist_ok=True)
        plt.savefig(plot_path, dpi=150)
        plt.close()

    return {
        "field_id": int(field_id),
        "area": str(pair_row["area"]),
        "season": str(pair_row["season"]),
        "date_t": str(pair_row["date_t"])[:10],
        "gap_days": int(pair_row["gap_days"]),
        "stage1_predicted_crop": pred_crop,
        "stage1_true_crop": str(feat_row["crop"]),
        "stage1_confidence": round(crop_conf, 4),
        "ndmi_t": round(float(pair_row["ndmi_t"]), 4),
        "pred_d_ndmi": round(pred_d_val, 4),
        "conformal_90_interval": ci90,
        "p_stress": round(p_stress_val, 4),
        "alert": alert,
        "days_to_thirst": dtt,
        "top_treeshap_drivers": drivers,
        "irrigation_advisory": advisory,
    }


def rank_fields(region="ALL", top_n=20, out_csv=None):
    """Score the latest pass of every field and rank Top-N most thirsty fields for irrigation priority."""
    crop_bundle, fc_bundle, conformal = load_artifacts()
    feats = pd.read_csv(PROCESSED_DATA_DIR / "features_2024.csv")
    pairs = pd.read_csv(FORECAST_DATA_DIR / "stress_pairs.csv", parse_dates=["date_t", "date_t1"])

    if region != "ALL":
        pairs = pairs[pairs["area"] == region].copy()

    # Take most recent observation pass per field (excluding already-harvested fields via causal guard)
    latest = pairs.sort_values("date_t").groupby("location_id", as_index=False).last()
    feats_idx = feats.set_index("location_id")

    # Stage 1 batch crop prediction
    f_sub = feats_idx.loc[latest["location_id"]].copy()
    f_sub["is_summer"] = (f_sub["season"] == "summer").astype(float)
    probs = crop_bundle["model"].predict_proba(f_sub[crop_bundle["columns"]])
    idx = np.argmax(probs, axis=1)
    pred_crops = crop_bundle["model"].classes_[idx]
    crop_confs = probs[np.arange(len(idx)), idx]

    # Stage 2 batch prediction
    X = design(latest, "past-only", crop_override=pd.Series(pred_crops, index=latest.index)).reindex(
        columns=fc_bundle["columns"], fill_value=0
    )
    pred_d, p_stress = ensemble_predict(fc_bundle, X)

    guarded = [
        is_causal_harvest_stage(r.ndvi_cummax, r.ndvi_ratio_peak, r.d_ndvi_1, r.days_since_ndvi_peak)
        for r in latest.itertuples()
    ]
    alerts = [
        generate_field_alert(c, float(cf), float(pd_v), float(nt), float(ps), bool(g))
        for c, cf, pd_v, nt, ps, g in zip(pred_crops, crop_confs, pred_d, latest["ndmi_t"], p_stress, guarded)
    ]

    rank_df = pd.DataFrame({
        "location_id": latest["location_id"].values,
        "area": latest["area"].values,
        "season": latest["season"].values,
        "date_t": latest["date_t"].dt.strftime("%Y-%m-%d").values,
        "gap_days": latest["gap_days"].values,
        "pred_crop": pred_crops,
        "crop_confidence": np.round(crop_confs, 4),
        "ndmi_t": np.round(latest["ndmi_t"].values, 4),
        "pred_d_ndmi": np.round(pred_d, 4),
        "p_stress": np.round(p_stress, 4),
        "harvest_guarded": guarded,
        "alert_level": [a["level"] for a in alerts],
        "alert_status": [a["status"] for a in alerts],
        "low_confidence": [a["low_confidence"] for a in alerts],
    }).sort_values(["alert_level", "p_stress", "pred_d_ndmi"], ascending=[False, False, True]).reset_index(drop=True)

    if out_csv:
        Path(out_csv).parent.mkdir(parents=True, exist_ok=True)
        rank_df.to_csv(out_csv, index=False)
    return rank_df.head(top_n), rank_df


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="End-to-End Inference CLI: Stage 1 + Stage 2 + Days-to-Thirst + Priority Ranking")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_field = sub.add_parser("field", help="Run full diagnostic & Days-to-Thirst prediction for a single field")
    p_field.add_argument("--field-id", type=int, required=True)
    p_field.add_argument("--area-m2", type=float, default=4200.0)
    p_field.add_argument("--pump-inch", type=int, default=4, choices=[3, 4, 5])
    p_field.add_argument("--method", default="flood", choices=["flood", "sprinkler", "drip"])
    p_field.add_argument("--plot", default=None, help="Optional path to save Days-to-Thirst PNG plot")

    p_rank = sub.add_parser("rank", help="Rank most thirsty fields across a region for irrigation priority")
    p_rank.add_argument("--region", default="ALL", choices=["ALL", "ZAN", "SGZ", "MLL"])
    p_rank.add_argument("--top", type=int, default=20)
    p_rank.add_argument("--out", default=str(TABLES_DIR / "forecasting" / "priority_ranking.csv"))

    args = ap.parse_args()
    if args.cmd == "field":
        res = predict_field(args.field_id, args.area_m2, args.pump_inch, args.method, args.plot)
        print(json.dumps(res, indent=2))
    elif args.cmd == "rank":
        top_df, full_df = rank_fields(args.region, args.top, args.out)
        print(f"=== Top-{args.top} Irrigation Priority Fields (region={args.region}, total_fields={len(full_df)}) ===")
        print(top_df.to_string(index=False))
        print(f"\nSaved full ranking -> {args.out}")
