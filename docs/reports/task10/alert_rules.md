# Alert Rules (Task 10)

| Level | Status | Condition | Message |
|---|---|---|---|
| 1 | Wait | `pred_d_ndmi >= -0.05` | Wait for the next pass; nothing worrying. |
| 2 | Monitor | `-0.10 <= pred_d_ndmi < -0.05` (or urgent downgraded by causal harvest guard) | Monitor the field; drying is starting to show. |
| 3 | Urgent | `(pred_d_ndmi < -0.10 OR p_stress >= 0.45) AND NOT causal_harvest_guard` | Urgent alert; inspect the field now. |

- **Boundaries**: `pred_d_ndmi == -0.05` is `Wait`; `pred_d_ndmi == -0.10` is `Monitor` (strict sharp-drying cut).
- **Low-confidence flag**: `crop_confidence < 0.60`, empirically validated via `outputs/tables/classification/confidence_reliability.csv` (below `0.60` Stage-1 accuracy drops to 38–56%; at `>= 0.60` accuracy jumps to 79–97%). The flag annotates the alert without changing its severity level.
- **Causal harvest guard**: triggers strictly on past-only observations (`ndvi_cummax >= 0.45`, `ndvi_ratio_peak < 0.62`, `d_ndvi_1 < -0.12`, `days_since_ndvi_peak >= 20`) and downgrades an Urgent alert to Monitor.
