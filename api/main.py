"""FastAPI Backend for Rayy AI — When Will the Field Get Thirsty?

Exposes all 13 ML & Platform features with in-memory cached models and datasets.
Run via:
  py -3.14 -m uvicorn api.main:app --reload --port 8000
"""
from __future__ import annotations

import io
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import FORECAST_DATA_DIR, PROCESSED_DATA_DIR
from src.forecasting.advanced_analytics import (
    CROP_NAMES_AR,
    REGION_META,
    analyze_custom_field,
    build_alert_dispatch,
    compute_irrigation_comparison,
    compute_peer_benchmark,
    compute_regional_water_savings_kpi,
    delete_alert_subscription,
    detect_irrigation_events,
    fetch_heatwave_overlay,
    get_crop_feedback_summary,
    list_alert_subscriptions,
    save_alert_subscription,
    save_crop_feedback,
    simulate_what_if,
    translate_shap_drivers,
)
from src.forecasting.alerting_engine import (
    generate_field_alert,
    is_causal_harvest_stage,
)
from src.forecasting.train_ndmi_forecaster import design
from src.predict import (
    ensemble_predict,
    estimate_days_to_thirst,
    load_artifacts,
    local_treeshap_drivers,
    predict_stage1_crop,
)

app = FastAPI(
    title="Rayy AI — Smart Irrigation & Moisture Forecasting API",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://rayy-ai.vercel.app",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AppState:
    def __init__(self) -> None:
        self.crop_bundle, self.fc_bundle, self.conformal = load_artifacts()
        self.fields = pd.read_csv(PROCESSED_DATA_DIR / "fields_2024.csv")
        self.feats = pd.read_csv(PROCESSED_DATA_DIR / "features_2024.csv")
        self.merged = pd.read_csv(PROCESSED_DATA_DIR / "merged_series_2024.csv")
        self.pairs = pd.read_csv(
            FORECAST_DATA_DIR / "stress_pairs.csv",
            parse_dates=["date_t", "date_t1"],
        )

        # Precompute latest scored pass for all 1,525 fields (instant map & priority queue)
        latest = self.pairs.sort_values("date_t").groupby("location_id", as_index=False).last()
        self.latest_pairs = latest.copy()
        self.latest_scored = self._score_snapshot(latest)

        # Precompute monthly snapshot dates for Time Slider
        self.pairs["ym"] = self.pairs["date_t"].dt.strftime("%Y-%m")
        self.timeline_months = sorted(self.pairs["ym"].dropna().unique().tolist())
        self._snapshot_cache: dict[str, pd.DataFrame] = {"latest": self.latest_scored}

    def _score_snapshot(self, snap_df: pd.DataFrame) -> pd.DataFrame:
        feats_idx = self.feats.set_index("location_id")
        valid_ids = [lid for lid in snap_df["location_id"] if lid in feats_idx.index]
        snap = snap_df[snap_df["location_id"].isin(valid_ids)].copy().reset_index(drop=True)

        f_sub = feats_idx.loc[snap["location_id"]].copy()
        f_sub["is_summer"] = (f_sub["season"] == "summer").astype(float)
        probs = self.crop_bundle["model"].predict_proba(f_sub[self.crop_bundle["columns"]])
        idx = np.argmax(probs, axis=1)
        pred_crops = self.crop_bundle["model"].classes_[idx]
        crop_confs = probs[np.arange(len(idx)), idx]

        X = design(snap, "past-only", crop_override=pd.Series(pred_crops, index=snap.index)).reindex(
            columns=self.fc_bundle["columns"], fill_value=0
        )
        pred_d, p_stress = ensemble_predict(self.fc_bundle, X)

        guarded = [
            is_causal_harvest_stage(r.ndvi_cummax, r.ndvi_ratio_peak, r.d_ndvi_1, r.days_since_ndvi_peak)
            for r in snap.itertuples()
        ]
        alerts = [
            generate_field_alert(c, float(cf), float(pd_v), float(nt), float(ps), bool(g))
            for c, cf, pd_v, nt, ps, g in zip(pred_crops, crop_confs, pred_d, snap["ndmi_t"], p_stress, guarded)
        ]

        coords = self.fields.set_index("location_id")[["lat", "lon"]]
        lat_vals = [float(coords.loc[lid, "lat"]) if lid in coords.index else 30.5 for lid in snap["location_id"]]
        lon_vals = [float(coords.loc[lid, "lon"]) if lid in coords.index else 31.2 for lid in snap["location_id"]]

        out = pd.DataFrame({
            "location_id": snap["location_id"].astype(int).values,
            "area": snap["area"].astype(str).values,
            "season": snap["season"].astype(str).values,
            "date_t": snap["date_t"].dt.strftime("%Y-%m-%d").values,
            "gap_days": snap["gap_days"].astype(int).values,
            "lat": np.round(lat_vals, 5),
            "lon": np.round(lon_vals, 5),
            "pred_crop": pred_crops,
            "true_crop": snap["crop"].astype(str).values,
            "crop_confidence": np.round(crop_confs, 4),
            "ndmi_t": np.round(snap["ndmi_t"].values, 4),
            "ndvi_t": np.round(snap["ndvi_lag0"].values, 4),
            "pred_d_ndmi": np.round(pred_d, 4),
            "p_stress": np.round(p_stress, 4),
            "harvest_guarded": guarded,
            "alert_level": [a["level"] for a in alerts],
            "alert_status": [a["status"] for a in alerts],
            "low_confidence": [a["low_confidence"] for a in alerts],
        })
        return out.sort_values(
            ["alert_level", "harvest_guarded", "p_stress", "pred_d_ndmi"],
            ascending=[False, True, False, True],
        ).reset_index(drop=True)

    def get_snapshot(self, month: str = "latest") -> pd.DataFrame:
        if month in self._snapshot_cache:
            return self._snapshot_cache[month]
        sub = self.pairs[self.pairs["ym"] == month]
        if sub.empty:
            return self.latest_scored
        snap = sub.sort_values("date_t").groupby("location_id", as_index=False).last()
        scored = self._score_snapshot(snap)
        self._snapshot_cache[month] = scored
        return scored


state: AppState | None = None


@app.on_event("startup")
def _startup() -> None:
    global state
    state = AppState()


def get_state() -> AppState:
    global state
    if state is None:
        state = AppState()
    return state


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------
class WhatIfRequest(BaseModel):
    temp_delta_c: float = Field(0.0, ge=-6.0, le=10.0)
    precip_delta_mm: float = Field(0.0, ge=0.0, le=50.0)
    et0_multiplier: float = Field(1.0, ge=0.6, le=1.8)
    extra_gap_days: int = Field(0, ge=-5, le=15)


class CalculatorRequest(BaseModel):
    area_m2: float = Field(4200.0, gt=50.0, le=5000000.0)
    crop: str = "wheat"
    et0_mm: float = Field(5.5, ge=0.5, le=15.0)
    precip_mm: float = Field(0.0, ge=0.0, le=50.0)
    pump_inch: int = Field(4, ge=3, le=5)
    current_method: str = "flood"


class CustomFieldRequest(BaseModel):
    lat: float = Field(..., ge=20.0, le=34.0)
    lon: float = Field(..., ge=24.0, le=37.0)
    area_m2: float = Field(4200.0, gt=10.0, le=500000000.0)
    crop: str = "wheat"
    pump_inch: int = Field(4, ge=3, le=5)
    method: str = "flood"


class FeedbackRequest(BaseModel):
    field_id: int
    area: str
    predicted_crop: str
    corrected_crop: str
    notes: str = ""


class SubscriptionRequest(BaseModel):
    field_id: int
    farmer_name: str = ""
    phone: str
    channel: str = "whatsapp"
    threshold: str = "urgent"


class DispatchRequest(BaseModel):
    field_id: int
    phone: str = ""
    area_m2: float = 4200.0
    pump_inch: int = 4
    method: str = "flood"


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health() -> dict[str, Any]:
    st = get_state()
    return {
        "status": "ok",
        "brand": "Rayy AI",
        "fields_loaded": int(len(st.latest_scored)),
        "forecast_pairs": int(len(st.pairs)),
        "timeline_months": st.timeline_months,
    }


@app.get("/api/overview")
def overview(region: str = Query("ALL")) -> dict[str, Any]:
    st = get_state()
    df = st.latest_scored if region == "ALL" else st.latest_scored[st.latest_scored["area"] == region]
    kpi = compute_regional_water_savings_kpi(df)

    crop_counts = df["pred_crop"].value_counts().to_dict()
    region_breakdown = {}
    for reg in ["ZAN", "SGZ", "MLL"]:
        sub = st.latest_scored[st.latest_scored["area"] == reg]
        region_breakdown[reg] = {
            **REGION_META[reg],
            "total": int(len(sub)),
            "urgent": int((sub["alert_level"] == 3).sum()),
            "monitor": int((sub["alert_level"] == 2).sum()),
            "wait": int((sub["alert_level"] == 1).sum()),
            "harvest_guarded": int(sub["harvest_guarded"].sum()),
            "mean_ndmi": round(float(sub["ndmi_t"].mean()), 4) if len(sub) else 0.0,
        }

    # Fetch live regional heatwave summary for center coordinate
    center = REGION_META.get(region, REGION_META["ZAN"])
    heatwave = fetch_heatwave_overlay(center["lat"], center["lon"], season="summer")

    return {
        "region": region,
        "kpi": kpi,
        "crop_distribution": crop_counts,
        "regions": region_breakdown,
        "timeline_months": st.timeline_months,
        "regional_weather": heatwave,
        "crop_names_ar": CROP_NAMES_AR,
    }


@app.get("/api/map/fields")
def map_fields(
    region: str = Query("ALL"),
    month: str = Query("latest"),
    crop: str = Query("ALL"),
    status: str = Query("ALL"),
) -> dict[str, Any]:
    st = get_state()
    df = st.get_snapshot(month)
    if region != "ALL":
        df = df[df["area"] == region]
    if crop != "ALL":
        df = df[df["pred_crop"].str.lower() == crop.lower()]
    if status == "harvest":
        df = df[df["harvest_guarded"] == True]  # noqa: E712
    elif status != "ALL":
        df = df[df["alert_status"] == status]

    records = df.to_dict(orient="records")
    return {
        "month": month,
        "count": len(records),
        "fields": records,
    }


@app.get("/api/field/{field_id}")
def field_detail(
    field_id: int,
    area_m2: float = Query(4200.0, gt=50.0),
    pump_inch: int = Query(4, ge=3, le=5),
    method: str = Query("flood"),
) -> dict[str, Any]:
    st = get_state()
    f_match = st.feats[st.feats["location_id"] == field_id]
    p_match = st.pairs[st.pairs["location_id"] == field_id].sort_values("date_t")
    coord_match = st.fields[st.fields["location_id"] == field_id]

    if f_match.empty or p_match.empty:
        raise HTTPException(status_code=404, detail=f"Field {field_id} not found")

    feat_row = f_match.iloc[0]
    pair_row = p_match.iloc[-1]
    lat = float(coord_match.iloc[0]["lat"]) if not coord_match.empty else 30.58
    lon = float(coord_match.iloc[0]["lon"]) if not coord_match.empty else 31.42

    pred_crop, crop_conf = predict_stage1_crop(st.crop_bundle, feat_row)

    row_df = pd.DataFrame([pair_row])
    X = design(row_df, "past-only", crop_override=pd.Series([pred_crop], index=row_df.index)).reindex(
        columns=st.fc_bundle["columns"], fill_value=0
    )
    pred_d, p_stress = ensemble_predict(st.fc_bundle, X)
    pred_d_val, p_stress_val = float(pred_d[0]), float(p_stress[0])

    area = str(pair_row["area"])
    q90 = st.conformal["by_region"].get(area, st.conformal["global"])["q90"] if st.conformal else 0.0864
    ci90 = [round(pred_d_val - q90, 4), round(pred_d_val + q90, 4)]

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

    dtt = estimate_days_to_thirst(st.fc_bundle, pair_row, pred_crop)
    # Reconcile Days-to-Thirst with current alert status so they never contradict
    if alert["status"] == "urgent" and not harvest_guarded:
        if dtt["days_to_urgent"] is None or dtt["days_to_urgent"] > int(pair_row["gap_days"]):
            dtt["days_to_urgent"] = 0
    elif alert["status"] == "wait":
        if dtt["days_to_urgent"] is not None and dtt["days_to_urgent"] <= 5:
            dtt["days_to_urgent"] = None
    raw_drivers = local_treeshap_drivers(st.fc_bundle, X, top_k=5)
    drivers = translate_shap_drivers(raw_drivers)

    # Historical Sentinel-2 time series
    hist_df = st.merged[st.merged["location_id"] == field_id].sort_values("date")
    history = [
        {
            "date": str(r.date)[:10],
            "ndmi": round(float(r.ndmi), 4) if pd.notna(r.ndmi) else None,
            "ndvi": round(float(r.ndvi), 4) if pd.notna(r.ndvi) else None,
            "ndre": round(float(r.ndre), 4) if pd.notna(r.ndre) else None,
        }
        for r in hist_df.itertuples()
    ]

    # Automatic Irrigation Event Detection
    irrigation_events = detect_irrigation_events(p_match)

    # Neighbor / Peer Benchmarking
    peer_bench = compute_peer_benchmark(
        field_id, area, pred_crop, float(pair_row["ndmi_t"]), pred_d_val, st.latest_scored
    )

    # 7-Day Live Open-Meteo Forecast & Heatwave Overlay
    heatwave = fetch_heatwave_overlay(lat, lon, season=str(pair_row["season"]))

    # Smart Irrigation & Cost Calculator
    daily_et0 = float(pair_row["past_et0"]) / 12.0 if pd.notna(pair_row.get("past_et0")) else 5.0
    daily_precip = float(pair_row["past_precip"]) / 12.0 if pd.notna(pair_row.get("past_precip")) else 0.0
    comparison = compute_irrigation_comparison(area_m2, pred_crop, daily_et0, daily_precip, pump_inch, method)

    # WhatsApp Dispatch
    pump_mins = comparison["methods"].get(method, comparison["methods"]["flood"])["minutes_per_event"]
    dispatch = build_alert_dispatch(
        field_id=field_id,
        area=area,
        crop=pred_crop,
        alert_status=alert["status"],
        days_to_urgent=dtt["days_to_urgent"],
        pump_minutes=pump_mins,
        heatwave_msg_ar=heatwave["message_ar"] if heatwave["heatwave_alert"] else "",
        heatwave_msg_en=heatwave["message_en"] if heatwave["heatwave_alert"] else "",
    )

    return {
        "field_id": int(field_id),
        "area": area,
        "region_meta": REGION_META.get(area, {"name_en": area, "name_ar": area}),
        "season": str(pair_row["season"]),
        "lat": round(lat, 5),
        "lon": round(lon, 5),
        "date_t": str(pair_row["date_t"])[:10],
        "gap_days": int(pair_row["gap_days"]),
        "stage1_predicted_crop": pred_crop,
        "stage1_crop_ar": CROP_NAMES_AR.get(pred_crop.lower(), pred_crop),
        "stage1_true_crop": str(feat_row["crop"]),
        "stage1_confidence": round(crop_conf, 4),
        "ndmi_t": round(float(pair_row["ndmi_t"]), 4),
        "ndvi_t": round(float(pair_row["ndvi_lag0"]), 4),
        "pred_d_ndmi": round(pred_d_val, 4),
        "conformal_90_interval": ci90,
        "q90": round(q90, 4),
        "p_stress": round(p_stress_val, 4),
        "alert": alert,
        "days_to_thirst": dtt,
        "top_treeshap_drivers": drivers,
        "history": history,
        "irrigation_events": irrigation_events,
        "peer_benchmark": peer_bench,
        "heatwave_overlay": heatwave,
        "irrigation_comparison": comparison,
        "alert_dispatch": dispatch,
    }


@app.post("/api/field/{field_id}/what-if")
def what_if(field_id: int, req: WhatIfRequest) -> dict[str, Any]:
    st = get_state()
    f_match = st.feats[st.feats["location_id"] == field_id]
    p_match = st.pairs[st.pairs["location_id"] == field_id].sort_values("date_t")
    if f_match.empty or p_match.empty:
        raise HTTPException(status_code=404, detail=f"Field {field_id} not found")

    pred_crop, crop_conf = predict_stage1_crop(st.crop_bundle, f_match.iloc[0])
    return simulate_what_if(
        st.fc_bundle,
        p_match.iloc[-1],
        pred_crop,
        crop_conf,
        temp_delta_c=req.temp_delta_c,
        precip_delta_mm=req.precip_delta_mm,
        et0_multiplier=req.et0_multiplier,
        extra_gap_days=req.extra_gap_days,
    )


@app.post("/api/calculator")
def calculator(req: CalculatorRequest) -> dict[str, Any]:
    return compute_irrigation_comparison(
        area_m2=req.area_m2,
        crop=req.crop,
        et0_mm=req.et0_mm,
        precip_mm=req.precip_mm,
        pump_inch=req.pump_inch,
        current_method=req.current_method,
    )


@app.post("/api/custom-field")
def custom_field(req: CustomFieldRequest) -> dict[str, Any]:
    st = get_state()
    return analyze_custom_field(
        lat=req.lat,
        lon=req.lon,
        area_m2=req.area_m2,
        crop=req.crop,
        pump_inch=req.pump_inch,
        method=req.method,
        fc_bundle=st.fc_bundle,
        conformal=st.conformal,
        fields_df=st.fields,
        latest_pairs_df=st.latest_pairs,
    )


@app.get("/api/priority-queue")
def priority_queue(
    region: str = Query("ALL"),
    status: str = Query("ALL"),
    top: int = Query(100, ge=5, le=2000),
) -> dict[str, Any]:
    st = get_state()
    df = st.latest_scored
    if region != "ALL":
        df = df[df["area"] == region]
    if status == "harvest":
        df = df[df["harvest_guarded"] == True]  # noqa: E712
    elif status != "ALL":
        df = df[df["alert_status"] == status]

    return {
        "region": region,
        "total_matching": int(len(df)),
        "items": df.head(top).to_dict(orient="records"),
    }


@app.get("/api/priority-queue/export")
def export_priority_queue(region: str = Query("ALL")) -> StreamingResponse:
    st = get_state()
    df = st.latest_scored if region == "ALL" else st.latest_scored[st.latest_scored["area"] == region]
    buf = io.StringIO()
    buf.write("\ufeff")  # UTF-8 BOM so Arabic opens cleanly in Excel
    df.to_csv(buf, index=False)
    buf.seek(0)
    filename = f"rayy_ai_priority_queue_{region}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@app.get("/api/feedback")
def list_feedback() -> dict[str, Any]:
    return get_crop_feedback_summary()


@app.post("/api/feedback")
def submit_feedback(req: FeedbackRequest) -> dict[str, Any]:
    return save_crop_feedback(
        field_id=req.field_id,
        area=req.area,
        predicted_crop=req.predicted_crop,
        corrected_crop=req.corrected_crop,
        notes=req.notes,
    )


@app.get("/api/alerts/subscriptions")
def get_subscriptions() -> dict[str, Any]:
    subs = list_alert_subscriptions()
    return {"count": len(subs), "subscriptions": subs}


@app.post("/api/alerts/subscribe")
def subscribe_alert(req: SubscriptionRequest) -> dict[str, Any]:
    try:
        return save_alert_subscription(
            field_id=req.field_id,
            farmer_name=req.farmer_name,
            phone=req.phone,
            channel=req.channel,
            threshold=req.threshold,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@app.delete("/api/alerts/subscriptions/{sub_id}")
def remove_subscription(sub_id: int) -> dict[str, Any]:
    try:
        return delete_alert_subscription(sub_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/alerts/dispatch")
def dispatch_alert(req: DispatchRequest) -> dict[str, Any]:
    detail = field_detail(req.field_id, area_m2=req.area_m2, pump_inch=req.pump_inch, method=req.method)
    pump_mins = detail["irrigation_comparison"]["methods"].get(req.method, detail["irrigation_comparison"]["methods"]["flood"])["minutes_per_event"]
    return build_alert_dispatch(
        field_id=req.field_id,
        area=detail["area"],
        crop=detail["stage1_predicted_crop"],
        alert_status=detail["alert"]["status"],
        days_to_urgent=detail["days_to_thirst"]["days_to_urgent"],
        pump_minutes=pump_mins,
        phone=req.phone,
        heatwave_msg_ar=detail["heatwave_overlay"]["message_ar"] if detail["heatwave_overlay"]["heatwave_alert"] else "",
        heatwave_msg_en=detail["heatwave_overlay"]["message_en"] if detail["heatwave_overlay"]["heatwave_alert"] else "",
    )
