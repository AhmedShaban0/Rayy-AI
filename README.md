# When Will the Field Get Thirsty?

Satellite-based crop classification (**Stage 1**) and next-pass moisture-change ($\Delta\text{NDMI}$) forecasting + irrigation alerting (**Stage 2**) for **Zankalon (ZAN)**, **Side Ghazi (SGZ)**, and **Mallawi (MLL)** in Egypt.

Built with Sentinel-2 L2A (NDVI/NDRE/NDMI), FAO WaPOR crop labels, Open-Meteo daily weather, and classical tabular ML (no deep learning / CV / NLP; no web app or Streamlit UI).

- **Dataset**: 1,525 fields in 2024 (ZAN 542, SGZ 625, MLL 358) + 377 fields in 2023.
- **Stage 1 (Crop Classification)**: Random/Grouped CV ~0.945 (`HistGradientBoosting`), Spatial ~0.80, Few-Shot Domain Adaptation (Shift-Aware FEDA @ 20%): **MLL `0.874`**, **SGZ `0.904`**, **ZAN `0.832`**.
- **Stage 2 ($\Delta\text{NDMI}$ Forecasting)**: 50,759 forecast pairs (38 causal features); Past-Only Ensemble (`LGBM-L1 + LGBM-L2 + HistGB-L1`) grouped MAE **`0.0377`** (skill **`0.445`** vs. persistence `0.0680`, R² `0.646`); cross-year skill SGZ **`0.309`**, MLL **`0.339`**; dedicated sharp-drying event classifier F1 **`0.690`** (`P=0.722, R=0.661`).

---

## Project Structure

```text
When-Will-the-Field-Get-Thirsty/
├── README.md                  # Project overview & quickstart
├── ARCHITECTURE.md            # Pipeline architecture & file map
├── ANTIGRAVITY.md             # Handover notes & remaining tasks
├── requirements.txt           # Python dependencies (CLI/ML only, no Streamlit)
├── .gitignore
├── data/
│   ├── raw/                   # Sentinel-2 JSONs & daily weather (wx_*.json)
│   ├── interim/               # Per-window extracted indices & Task 1 coverage/gap audits
│   └── processed/             # Canonical datasets (fields, merged_series, base9, features)
│       └── forecast/          # Task 8 ΔNDMI forecast pairs & pair audits
├── src/
│   ├── config.py              # Centralized filesystem paths
│   ├── ingestion/             # Stage 0: WaPOR sampling, Sentinel-2 & weather ingestion
│   ├── classification/        # Stage 1: EDA, crop classifiers, transfer eval (Farida), few-shot
│   └── forecasting/           # Stage 2: ΔNDMI pairs/baselines, forecaster, alerting engine
├── notebooks/                 # Numbered Jupyter notebooks (00 master -> 06 transfer eval)
├── models/                    # Trained artifacts (crop_model.joblib, forecast_model.joblib)
├── outputs/
│   ├── figures/               # Plots grouped by stage (curves, eda, classification, transfer, fewshot, forecasting)
│   └── tables/                # Metrics & prediction CSV/JSON tables grouped by stage
├── docs/
│   ├── deliverables/          # Arabic explainer PDF (v7)
│   └── reports/               # Task 4–10 reports, alert rules, and advisory docs
└── archive/                   # Legacy/uncorrected snapshots kept for reference
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full stage-by-stage data flow and task mapping.

---

## Quickstart

```bash
pip install -r requirements.txt

# Stage 2: Build ΔNDMI forecast pairs & baselines (Task 8)
python src/forecasting/build_forecast_pairs.py

# Stage 2: Train ΔNDMI forecaster & evaluate splits (Task 9)
python src/forecasting/train_ndmi_forecaster.py

# Stage 2: Run alerting engine self-test or threshold sweep (Task 10)
python src/forecasting/alerting_engine.py selftest
python src/forecasting/alerting_engine.py sweep

# Diagnostics: Split Conformal Intervals, Exact TreeSHAP & Error Analysis
python src/forecasting/diagnostics_and_uncertainty.py

# End-to-End Inference CLI (Days-to-Thirst + Priority Ranking)
python src/predict.py field --field-id 287 --plot outputs/figures/forecasting/days_to_thirst_example.png
python src/predict.py rank --region ALL --top 20

# Automated Unit & Integrity Test Suite
python -m unittest discover -s tests -v
```

---

## Task Status

| Task | Scope | Status | Primary Location |
|---|---|---|---|
| 1 | WaPOR sampling, Sentinel-2 & weather merge | Done | `src/ingestion/`, `notebooks/01_data_merging.ipynb` |
| 2 | Base-9 seasonal curve features | Done | `notebooks/02_curve_features_base9.ipynb`, `data/processed/base9_*.csv` |
| 3 | Rich feature engineering | Done | `notebooks/03_rich_feature_engineering.ipynb`, `data/processed/features_*.csv` |
| 4 | EDA & preprocessing docs | Done | `src/classification/eda_and_docs.py`, `docs/reports/task4_*.md` |
| 5 | Crop classification models | Done | `src/classification/train_classifiers.py`, `outputs/tables/classification/` |
| 6 | Spatial & temporal transfer evaluation (**Farida**) | Done | `src/classification/eval_spatial_temporal.py`, `docs/reports/task6_findings.md` |
| 7 | Few-shot regional calibration (corrected) | Done | `src/classification/fewshot_calibration.py`, `outputs/tables/fewshot/` |
| 8 | $\Delta\text{NDMI}$ forecast pairs & baselines | Done | `src/forecasting/build_forecast_pairs.py`, `data/processed/forecast/` |
| 9 | $\Delta\text{NDMI}$ forecaster (past-only LightGBM) | Done | `src/forecasting/train_ndmi_forecaster.py`, `models/forecast_model.joblib` |
| 10 | Alerting engine, threshold sweep & advisory calc | Done | `src/forecasting/alerting_engine.py`, `docs/reports/task10/` |
