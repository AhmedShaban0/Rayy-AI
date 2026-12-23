# Task 9 report — ΔNDMI forecasting (Upgraded 2026-12-20)

- **Features**: 38 strictly causal past-only features (16 original + 22 new: red-edge `ndre` lags/deltas, daily change rates, ΔNDMI acceleration, causal running-peak phenology `ndvi_ratio_peak` & `days_since_ndvi_peak`, canopy-moisture coupling, past water balance & gap-scaled ET0 demand) + one-hot `area, season, crop`.
- **Grouped 5-Fold (PAST-ONLY)**:
  - **Ensemble (`0.45 LGBM-L1 + 0.35 LGBM-L2 + 0.20 HistGB-L1`)**: **MAE `0.0377`** (was `0.0407`), **R² `0.6458`** (`LGBM-L2` = `0.6597`), **Skill vs Persistence `0.4452`** (was `0.402`).
  - Future-weather ablation: MAE `0.0377` (skill `0.4462`) — negligible gain; deployed strictly **PAST-ONLY**.
- **Generalization Splits (PAST-ONLY Ensemble)**:
  - **Spatial (West → East)**: MAE `0.0432` (was `0.0457`), **Skill `0.3910`** (was `0.355`).
  - **In-Season 70/30 Regime Shift**: MAE `0.0476` (was `0.0515`), **Skill `0.2282`** (was `0.165`).
  - **Cross-Year 2024 → 2023 Summer**: **SGZ Skill `0.3087`** (was `0.264`), **MLL Skill `0.3387`** (was `0.281`).
- **Sharp-Drying Event Detection (`ΔNDMI < -0.10`, Grouped OOF, base rate `0.111`)**:
  - Upgraded regression (`y_pred < -0.10`): Precision **`0.778`**, Recall `0.557`, F1 `0.649`.
  - **Dedicated Event Classifier (`p_stress >= 0.40`)**: Precision `0.722`, **Recall `0.661`**, **F1 `0.690`** (at `p >= 0.35`: F1 `0.691`).
  - **Causal Non-Leaky Harvest Guard** (`ndvi_cummax >= 0.45 & ndvi_ratio_peak < 0.62 & d_ndvi_1 < -0.12 & days_since_ndvi_peak >= 20`):
    - Hybrid (`y_pred < -0.10 OR p >= 0.45`) + causal guard: **Precision `0.731`, Recall `0.544`, F1 `0.624`** (vs. old leaky guard Recall `0.310`, F1 `0.422`).
- **Deployed Artifacts**: `models/forecast_model.joblib` (past-only ensemble + event classifier), `models/crop_model.joblib` (`HistGradientBoosting` on RICH+`is_summer`).
