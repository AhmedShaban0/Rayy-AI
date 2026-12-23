"""Task 8 (Upgraded): ΔNDMI forecast pairs with strictly causal phenology/red-edge/weather features + 3 baselines."""
import argparse, json, os, sys
from pathlib import Path
import numpy as np, pandas as pd
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.model_selection import GroupKFold

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from src.config import RAW_DATA_DIR, PROCESSED_DATA_DIR, FORECAST_DATA_DIR, TABLES_DIR

BASE_COLS = [
    "location_id", "area", "block", "season", "crop", "date_t", "date_t1",
    "gap_days", "month_t", "ndmi_t", "ndmi_t1", "d_ndmi",
    "d_ndvi_1", "d_ndmi_1",
    "ndvi_lag0", "ndvi_lag1", "ndvi_lag2",
    "ndmi_lag0", "ndmi_lag1", "ndmi_lag2",
    "msi_lag0", "msi_lag1", "msi_lag2",
    "fut_et0", "fut_tmax", "fut_precip",
    "past_et0", "past_tmax", "past_precip",
]

ENRICHED_COLS = [
    # Red-edge chlorophyll / early stress
    "ndre_lag0", "ndre_lag1", "d_ndre_1",
    # Temporal rates & acceleration (strictly causal)
    "prev_gap_days", "d_ndmi_rate", "d_ndvi_rate", "dd_ndmi",
    # Calendar & causal season phenology
    "doy_t", "sin_doy", "cos_doy", "obs_idx", "days_since_start",
    "ndvi_cummax", "ndvi_ratio_peak", "ndmi_cummax", "ndmi_drop_from_peak",
    "days_since_ndvi_peak",
    # Canopy-moisture coupling
    "ndmi_minus_ndvi", "ndmi_to_ndvi_ratio",
    # Past water balance & gap-scaled demand (no future weather)
    "past_water_balance", "expected_et0_over_gap", "tmax_x_gap",
]

COLS = BASE_COLS + ENRICHED_COLS

FEATS = [
    "gap_days", "month_t", "d_ndvi_1", "d_ndmi_1",
    "ndvi_lag0", "ndvi_lag1", "ndvi_lag2",
    "ndmi_lag0", "ndmi_lag1", "ndmi_lag2",
    "msi_lag0", "msi_lag1", "msi_lag2",
    "past_et0", "past_tmax", "past_precip",
]


def load_wx(year):
    wx = {}
    for area in ["ZAN", "SGZ", "MLL"]:
        p = RAW_DATA_DIR / f"wx_{area.lower()}_{year}.json"
        if not p.exists():
            continue
        d = json.load(open(p))["daily"]
        wx[area] = pd.DataFrame({
            "date": pd.to_datetime(d["time"]),
            "et0": d["et0_fao_evapotranspiration"],
            "tmax": d["temperature_2m_max"],
            "precip": d["precipitation_sum"],
        }).set_index("date").sort_index()
    return wx


def wx_win(wx, area, start, end):
    if area not in wx:
        return (np.nan,) * 3
    w = wx[area].loc[start:end]
    if w.empty:
        return (np.nan,) * 3
    return float(w.et0.sum()), float(w.tmax.mean()), float(w.precip.sum())


def build(year):
    series = pd.read_csv(PROCESSED_DATA_DIR / f"merged_series_{year}.csv", parse_dates=["date"])
    feats = pd.read_csv(PROCESSED_DATA_DIR / f"features_{year}.csv")
    meta = feats.set_index("location_id")[["area", "block", "season", "crop"]]
    series = series.join(meta, on="location_id")
    wx = load_wx(year)
    audit = []

    def count(rule, area, season, n):
        audit.append({"rule": rule, "area": area, "season": season, "count": int(n)})

    # Tile dedup: lowest cloud per location-date
    before = len(series)
    series = series.sort_values("cloud_cover").drop_duplicates(["location_id", "date"], keep="first")
    count("tile_duplicates_removed", "ALL", "ALL", before - len(series))

    rows = []
    for loc, g in series.groupby("location_id"):
        g = g.sort_values("date").reset_index(drop=True)
        area, block, season, crop = g.area.iloc[0], g.block.iloc[0], g.season.iloc[0], g.crop.iloc[0]
        valid = g[g.ndmi.notna()].reset_index(drop=True)
        count("passes_missing_ndmi", area, season, len(g) - len(valid))
        if len(valid) < 2:
            continue

        start_date = valid.iloc[0].date
        ndvi_cummax = -np.inf
        ndmi_cummax = -np.inf
        ndvi_peak_date = start_date

        for i in range(len(valid) - 1):
            t, t1 = valid.iloc[i], valid.iloc[i + 1]

            # Update strictly causal running peaks up to and including pass t
            if pd.notna(t.ndvi) and t.ndvi > ndvi_cummax:
                ndvi_cummax = float(t.ndvi)
                ndvi_peak_date = t.date
            if pd.notna(t.ndmi) and t.ndmi > ndmi_cummax:
                ndmi_cummax = float(t.ndmi)

            gap = (t1.date - t.date).days
            if gap < 3:
                count("rejected_gap_lt_3", area, season, 1)
                continue
            if gap > 30:
                count("rejected_gap_gt_30", area, season, 1)
                continue

            lag1 = valid.iloc[i - 1] if i >= 1 else None
            lag2 = valid.iloc[i - 2] if i >= 2 else None

            def msi(x):
                return (1.0 - x) / (1.0 + x) if pd.notna(x) else np.nan

            past = wx_win(wx, area, t.date - pd.Timedelta(days=12), t.date - pd.Timedelta(days=1))
            fut = wx_win(wx, area, t.date + pd.Timedelta(days=1), t1.date)

            d_ndvi_1 = (t.ndvi - lag1.ndvi) if lag1 is not None else np.nan
            d_ndmi_1 = (t.ndmi - lag1.ndmi) if lag1 is not None else np.nan
            d_ndre_1 = (t.ndre - lag1.ndre) if (lag1 is not None and pd.notna(t.ndre) and pd.notna(lag1.ndre)) else np.nan
            prev_gap = float((t.date - lag1.date).days) if lag1 is not None else np.nan
            d_ndmi_rate = d_ndmi_1 / max(prev_gap, 1.0) if pd.notna(d_ndmi_1) and pd.notna(prev_gap) else np.nan
            d_ndvi_rate = d_ndvi_1 / max(prev_gap, 1.0) if pd.notna(d_ndvi_1) and pd.notna(prev_gap) else np.nan
            dd_ndmi = ((t.ndmi - lag1.ndmi) - (lag1.ndmi - lag2.ndmi)) if (lag1 is not None and lag2 is not None) else np.nan

            doy = int(t.date.dayofyear)
            sin_doy = float(np.sin(2.0 * np.pi * doy / 365.25))
            cos_doy = float(np.cos(2.0 * np.pi * doy / 365.25))
            days_since_start = int((t.date - start_date).days)
            days_since_peak = int((t.date - ndvi_peak_date).days)
            ndvi_ratio_peak = float(t.ndvi / max(ndvi_cummax, 0.05)) if pd.notna(t.ndvi) and ndvi_cummax > -1 else np.nan
            ndmi_drop_peak = float(t.ndmi - ndmi_cummax) if pd.notna(t.ndmi) and ndmi_cummax > -1 else np.nan
            ndmi_minus_ndvi = float(t.ndmi - t.ndvi) if (pd.notna(t.ndmi) and pd.notna(t.ndvi)) else np.nan
            ndmi_to_ndvi = float(t.ndmi / max(t.ndvi + 0.1, 0.1)) if (pd.notna(t.ndmi) and pd.notna(t.ndvi)) else np.nan

            past_wb = (past[0] - past[2]) if (pd.notna(past[0]) and pd.notna(past[2])) else np.nan
            exp_et0_gap = (past[0] / 12.0) * gap if pd.notna(past[0]) else np.nan
            tmax_x_gap = past[1] * gap if pd.notna(past[1]) else np.nan

            rows.append(dict(
                location_id=loc, area=area, block=block, season=season, crop=crop,
                date_t=t.date.date(), date_t1=t1.date.date(), gap_days=gap, month_t=t.date.month,
                ndmi_t=t.ndmi, ndmi_t1=t1.ndmi, d_ndmi=t1.ndmi - t.ndmi,
                d_ndvi_1=d_ndvi_1, d_ndmi_1=d_ndmi_1,
                ndvi_lag0=t.ndvi, ndvi_lag1=lag1.ndvi if lag1 is not None else np.nan,
                ndvi_lag2=lag2.ndvi if lag2 is not None else np.nan,
                ndmi_lag0=t.ndmi, ndmi_lag1=lag1.ndmi if lag1 is not None else np.nan,
                ndmi_lag2=lag2.ndmi if lag2 is not None else np.nan,
                msi_lag0=msi(t.ndmi), msi_lag1=msi(lag1.ndmi) if lag1 is not None else np.nan,
                msi_lag2=msi(lag2.ndmi) if lag2 is not None else np.nan,
                fut_et0=fut[0], fut_tmax=fut[1], fut_precip=fut[2],
                past_et0=past[0], past_tmax=past[1], past_precip=past[2],
                ndre_lag0=t.ndre, ndre_lag1=lag1.ndre if lag1 is not None else np.nan, d_ndre_1=d_ndre_1,
                prev_gap_days=prev_gap, d_ndmi_rate=d_ndmi_rate, d_ndvi_rate=d_ndvi_rate, dd_ndmi=dd_ndmi,
                doy_t=doy, sin_doy=sin_doy, cos_doy=cos_doy, obs_idx=i, days_since_start=days_since_start,
                ndvi_cummax=ndvi_cummax, ndvi_ratio_peak=ndvi_ratio_peak,
                ndmi_cummax=ndmi_cummax, ndmi_drop_from_peak=ndmi_drop_peak,
                days_since_ndvi_peak=days_since_peak,
                ndmi_minus_ndvi=ndmi_minus_ndvi, ndmi_to_ndvi_ratio=ndmi_to_ndvi,
                past_water_balance=past_wb, expected_et0_over_gap=exp_et0_gap, tmax_x_gap=tmax_x_gap,
                harvest_flag=bool(t1.ndvi - t.ndvi < -0.25),
            ))
            count("accepted", area, season, 1)

    pairs = pd.DataFrame(rows)
    s = pairs.dropna(subset=["ndmi_lag0"]).head(1000)
    assert np.allclose(s.msi_lag0, (1 - s.ndmi_lag0) / (1 + s.ndmi_lag0))
    audit_df = pd.DataFrame(audit).groupby(["rule", "area", "season"], as_index=False)["count"].sum()
    return pairs, audit_df


def metrics(y, p, y_persist_mae=None):
    y, p = np.asarray(y, float), np.asarray(p, float)
    mae = np.mean(np.abs(y - p))
    rmse = np.sqrt(np.mean((y - p) ** 2))
    bias = np.mean(p - y)
    r2 = 1 - np.sum((y - p) ** 2) / np.sum((y - y.mean()) ** 2)
    skill = 1 - mae / y_persist_mae if y_persist_mae else 0.0
    return dict(mae=mae, rmse=rmse, bias=bias, r2=r2, skill_vs_persistence=skill, n=len(y))


def baselines(pairs):
    out = []
    gkf = GroupKFold(5)
    for fold, (tr, te) in enumerate(gkf.split(pairs, groups=pairs.location_id)):
        assert not set(pairs.location_id.iloc[tr]) & set(pairs.location_id.iloc[te])
        train, test = pairs.iloc[tr], pairs.iloc[te]
        clim = train.groupby(["crop", "month_t"]).d_ndmi.mean()
        gmean = train.d_ndmi.mean()
        preds = {
            "persistence": np.zeros(len(test)),
            "climatology": test.apply(lambda r: clim.get((r.crop, r.month_t), gmean), axis=1).values,
        }
        ar = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), Ridge(alpha=1.0))
        ar.fit(train[FEATS], train.d_ndmi)
        preds["linear_ar"] = ar.predict(test[FEATS])
        for name, p in preds.items():
            for region, mask in [("ALL", np.ones(len(test), bool))] + [
                (a, (test.area == a).values) for a in sorted(test.area.unique())
            ]:
                if mask.sum() < 10:
                    continue
                m = metrics(test.d_ndmi.values[mask], p[mask], np.mean(np.abs(test.d_ndmi.values[mask])))
                out.append(dict(baseline=name, split="grouped5fold", fold=fold, region=region, **m))
    return pd.DataFrame(out)


if __name__ == "__main__":
    FORECAST_DATA_DIR.mkdir(parents=True, exist_ok=True)
    out_tables = TABLES_DIR / "forecasting"
    out_tables.mkdir(parents=True, exist_ok=True)
    for year, suffix in [(2024, ""), (2023, "_2023")]:
        pairs, audit = build(year)
        pairs[COLS + ["harvest_flag"]].to_csv(FORECAST_DATA_DIR / f"stress_pairs{suffix}.csv", index=False)
        audit.to_csv(FORECAST_DATA_DIR / f"pair_audit{suffix}.csv", index=False)
        print(year, len(pairs), "pairs", pairs.groupby(["area", "season"]).size().to_dict(),
              "harvest_flagged", int(pairs.harvest_flag.sum()))
        if year == 2024:
            dummy = pairs.groupby("location_id").head(4).head(40)
            dummy[COLS].to_csv(FORECAST_DATA_DIR / "stress_pairs_dummy.csv", index=False)
            bl = baselines(pairs)
            bl.to_csv(out_tables / "baseline_results.csv", index=False)
            print(bl[bl.region == "ALL"].groupby("baseline")[["mae", "rmse", "r2", "skill_vs_persistence"]].mean().round(4))
