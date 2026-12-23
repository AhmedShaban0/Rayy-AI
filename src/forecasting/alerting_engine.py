"""Task 10 (Upgraded): alerting decision engine + causal harvest guard + threshold sweep + advisory calculator.
No web app. Pure functions + CLI: selftest | sweep | gap-check | advisory."""
import argparse, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from src.config import TABLES_DIR, REPORTS_DIR

SHARP_DRYING_THRESHOLD = -0.10   # strict: exactly -0.10 is Monitor
MILD_DROP_THRESHOLD = -0.05      # exactly -0.05 is Wait
EVENT_PROB_THRESHOLD = 0.45      # calibrated sharp-drying classifier threshold (P(d_ndmi < -0.10))
CONFIDENCE_CUT = 0.60            # empirically validated via confidence_reliability.csv (<0.60 acc=56%, >=0.60 acc=79-97%)

MSG = {
    1: "Wait for the next pass; nothing worrying.",
    2: "Monitor the field; drying is starting to show.",
    3: "Urgent alert; inspect the field now.",
}


def is_causal_harvest_stage(ndvi_cummax=None, ndvi_ratio_peak=None, d_ndvi_1=None, days_since_ndvi_peak=None):
    """Strictly causal (past-only) senescence/post-harvest guard."""
    if None in (ndvi_cummax, ndvi_ratio_peak, d_ndvi_1, days_since_ndvi_peak):
        return False
    return bool(
        (ndvi_cummax >= 0.45)
        and (ndvi_ratio_peak < 0.62)
        and (d_ndvi_1 < -0.12)
        and (days_since_ndvi_peak >= 20)
    )


def generate_field_alert(
    predicted_crop,
    crop_confidence,
    pred_d_ndmi,
    ndmi_t,
    p_stress=None,
    causal_harvest_guard=False,
):
    urgent_by_reg = pred_d_ndmi < SHARP_DRYING_THRESHOLD
    urgent_by_clf = (p_stress is not None) and (p_stress >= EVENT_PROB_THRESHOLD)

    if (urgent_by_reg or urgent_by_clf) and not causal_harvest_guard:
        level, status = 3, "urgent"
    elif (pred_d_ndmi < MILD_DROP_THRESHOLD) or ((urgent_by_reg or urgent_by_clf) and causal_harvest_guard):
        level, status = 2, "monitor"
    else:
        level, status = 1, "wait"

    low = crop_confidence is not None and crop_confidence < CONFIDENCE_CUT
    reason = f"crop={predicted_crop} conf={crop_confidence} pred_d_ndmi={pred_d_ndmi:.3f} ndmi_t={ndmi_t:.3f}"
    if p_stress is not None:
        reason += f" p_stress={p_stress:.3f}"
    if causal_harvest_guard:
        reason += "; causal harvest/senescence guard applied"
    if low:
        reason += "; low crop confidence"

    return dict(
        level=level,
        status=status,
        low_confidence=bool(low),
        harvest_guarded=bool(causal_harvest_guard),
        message=MSG[level],
        reason=reason,
    )


# FAO-56 Kc (mid-season, Table 12) - declared lookup, advisory only
KC = {"wheat": 1.15, "maize": 1.20, "rice": 1.20, "cotton": 1.15, "clover": 1.00,
      "sugarbeet": 1.10, "vegetables": 1.05}
PUMP_FLOW_M3H = {3: 60.0, 4: 110.0, 5: 170.0}      # assumed demo values, not measured
EFFICIENCY = {"flood": 0.55, "sprinkler": 0.75, "drip": 0.90}


def estimate_advisory_minutes(area_m2, crop, et0_mm, precip_mm, pump_inch, irrigation_method):
    kc = KC.get(str(crop).lower(), 1.0)
    net_mm = max(kc * et0_mm - precip_mm, 0.0)
    volume_m3 = net_mm / 1000.0 * area_m2 / EFFICIENCY[irrigation_method]
    minutes = volume_m3 / PUMP_FLOW_M3H[int(pump_inch)] * 60.0
    return dict(
        minutes_low=round(minutes * 0.85, 1),
        minutes_high=round(minutes * 1.15, 1),
        assumptions=(
            f"Kc={kc} (FAO-56 mid-season), net={net_mm:.2f}mm, eff={EFFICIENCY[irrigation_method]}, "
            f"assumed demo flow {PUMP_FLOW_M3H[int(pump_inch)]} m3/h for {pump_inch}in pump; "
            "±15% scenario band, not accuracy; advisory arithmetic, not a model prediction"
        ),
    )


def sweep(preds_path, thresholds, out):
    import pandas as pd
    df = pd.read_csv(preds_path)
    best = df.groupby("model").apply(lambda g: (g.y_true - g.y_pred).abs().mean()).idxmin()
    g = df[df.model == best]
    lines = [
        f"# Threshold sweep (model={best}, grouped OOF folds, n={len(g)})", "",
        "| threshold | precision | recall | F1 | base_rate | hits | misses | false_alarms |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for th in thresholds:
        alert, true = g.y_pred < th, g.y_true < th
        tp = int((alert & true).sum())
        fp = int((alert & ~true).sum())
        fn = int((~alert & true).sum())
        prec = tp / (tp + fp) if tp + fp else 0
        rec = tp / (tp + fn) if tp + fn else 0
        f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0
        lines.append(f"| {th} | {prec:.3f} | {rec:.3f} | {f1:.3f} | {true.mean():.3f} | {tp} | {fn} | {fp} |")
    lines += ["", "-0.10 kept as the operating threshold: middle of the sweep, fixed before evaluation in the hub spec."]
    Path(out).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))


def selftest():
    assert generate_field_alert("wheat", 0.9, -0.05, 0.3)["level"] == 1
    assert generate_field_alert("wheat", 0.9, -0.10, 0.3)["level"] == 2
    assert generate_field_alert("wheat", 0.9, -0.101, 0.3)["level"] == 3
    assert generate_field_alert("wheat", 0.9, 0.02, 0.3)["level"] == 1
    assert generate_field_alert("wheat", 0.4, -0.2, 0.3)["low_confidence"] is True
    # Hybrid event classifier trigger + causal harvest guard downgrade
    assert generate_field_alert("wheat", 0.9, -0.08, 0.3, p_stress=0.50)["level"] == 3
    assert generate_field_alert("wheat", 0.9, -0.15, 0.3, causal_harvest_guard=True)["level"] == 2
    assert is_causal_harvest_stage(0.70, 0.50, -0.18, 30) is True
    assert is_causal_harvest_stage(0.70, 0.85, -0.05, 10) is False
    r = estimate_advisory_minutes(4200, "clover", 5.0, 0.0, 4, "flood")
    assert 0 < r["minutes_low"] < r["minutes_high"]
    print("selftest OK", r)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd")
    ap.add_argument("--preds", default=str(TABLES_DIR / "forecasting" / "predictions_forecast.csv"))
    ap.add_argument("--thresholds", nargs="+", type=float, default=[-0.08, -0.10, -0.12])
    ap.add_argument("--out", default=str(REPORTS_DIR / "task10" / "results_thresholds.md"))
    a = ap.parse_args()
    if a.cmd == "selftest":
        selftest()
    elif a.cmd == "sweep":
        sweep(a.preds, a.thresholds, a.out)
    else:
        print(f"gap-check/advisory: see {REPORTS_DIR / 'task10'}")
