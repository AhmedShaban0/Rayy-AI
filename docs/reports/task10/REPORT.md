# Task 10 report — Alerting Engine (Upgraded 2026-12-20)

- **Engine**: `src/forecasting/alerting_engine.py` — `generate_field_alert` (supports regression threshold + calibrated `p_stress` event classifier + causal senescence/harvest guard), `is_causal_harvest_stage`, `estimate_advisory_minutes`, and `selftest` (all boundaries verified).
- **Threshold Sweep (Upgraded Ensemble, Grouped OOF)**: see `docs/reports/task10/results_thresholds.md`. Operating threshold remains `-0.10` per spec.
- **Event Classifier & Causal Harvest Guard**:
  - Dedicated event classifier (`p_stress >= 0.40`): Precision `0.722`, Recall `0.661`, F1 `0.690` (vs. old `0.636`).
  - Hybrid + Causal Non-Leaky Harvest Guard: Precision `0.731`, Recall `0.544`, F1 `0.624` (replaces old leaky harvest guard which collapsed Recall to `0.310`).
- **Honest Predicted-Crop Gap Check**: completed with 5-fold grouped OOF Stage-1 (`HistGradientBoosting`, 94.36% acc) — `MAE true vs predicted = 0.03808 vs 0.03808`, `99.97%` alert agreement, and `CONFIDENCE_CUT = 0.60` empirically validated via `confidence_reliability.csv`.
- **NO WEB APP**: Streamlit `app.py` intentionally not built per Ahmed's instruction.
