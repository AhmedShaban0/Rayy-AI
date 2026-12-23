# Project Architecture — When Will the Field Get Thirsty?

## End-to-End Pipeline

```mermaid
flowchart LR
    subgraph S0["Stage 0: Data Ingestion (Task 1)"]
        W["WaPOR Field Sampling<br/>src/ingestion/sample_wapor_fields.py"]
        S2["Sentinel-2 L2A Extraction<br/>src/ingestion/extract_sentinel2.py"]
        WX["Open-Meteo Weather<br/>src/ingestion/stac_weather_ingest.py"]
        RAW["data/raw/ & data/interim/"]
        W --> RAW
        S2 --> RAW
        WX --> RAW
    end

    subgraph S1["Stage 1: Crop Classification (Tasks 2–7)"]
        FE["Curve & Rich Features<br/>notebooks/02..03 → data/processed/features_*.csv"]
        EDA["EDA & Docs (Task 4)<br/>src/classification/eda_and_docs.py"]
        CLF["Crop Classifiers (Task 5)<br/>src/classification/train_classifiers.py"]
        TR["Spatial/Temporal Transfer (Task 6 — Farida)<br/>src/classification/eval_spatial_temporal.py"]
        FS["Few-Shot Calibration (Task 7)<br/>src/classification/fewshot_calibration.py"]
        M1["models/crop_model.joblib"]
        RAW --> FE --> EDA
        FE --> CLF --> M1
        CLF --> TR --> FS
    end

    subgraph S2P["Stage 2: ΔNDMI Forecasting & Alerting (Tasks 8–10)"]
        PAIRS["Forecast Pairs & Baselines (Task 8)<br/>src/forecasting/build_forecast_pairs.py"]
        FC["ΔNDMI Forecaster (Task 9)<br/>src/forecasting/train_ndmi_forecaster.py"]
        M2["models/forecast_model.joblib"]
        ALT["Alerting & Advisory Engine (Task 10)<br/>src/forecasting/alerting_engine.py"]
        FE --> PAIRS
        RAW --> PAIRS
        PAIRS --> FC --> M2 --> ALT
    end
```

---

## Directory Responsibilities

| Directory | Purpose | Key Files |
|---|---|---|
| `src/config.py` | Single source of truth for all project paths | `ROOT`, `DATA_DIR`, `MODELS_DIR`, `OUTPUTS_DIR`, `REPORTS_DIR` |
| `src/ingestion/` | External data collection (WaPOR, STAC Sentinel-2, weather) | `sample_wapor_fields.py`, `extract_sentinel2.py`, `stac_weather_ingest.py` |
| `src/classification/` | Stage 1 EDA, training, transfer evaluation, and few-shot calibration | `eda_and_docs.py`, `train_classifiers.py`, `eval_spatial_temporal.py`, `per_crop_diagnostics.py`, `plot_transfer_figures.py`, `fewshot_calibration.py` |
| `src/forecasting/` | Stage 2 pair generation, LightGBM forecasting, alerting & FAO-56 advisory | `build_forecast_pairs.py`, `train_ndmi_forecaster.py`, `alerting_engine.py` |
| `data/raw/` | Unmodified API responses (`s2_*.json`, `wx_*.json`) | 7 JSON files |
| `data/interim/` | Per-window spectral extracts (`ndvi/ndmi/ndre/ndwi_*`) & gap/coverage reports | 52 CSV files |
| `data/processed/` | Canonical feature tables (`fields_*`, `merged_series_*`, `base9_*`, `features_*`) and `forecast/` pairs | 13 CSV files |
| `models/` | Serialized scikit-learn / LightGBM artifacts | `crop_model.joblib`, `forecast_model.joblib` |
| `notebooks/` | Interactive exploration and master presentation notebook | `00_master_project_notebook.ipynb` through `06_transfer_evaluation.ipynb` |
| `outputs/figures/` | Publication/report plots partitioned by stage | `curves/`, `eda/`, `classification/`, `transfer/`, `fewshot/`, `forecasting/` |
| `outputs/tables/` | Evaluation metrics, predictions, and diagnostics partitioned by stage | `eda/`, `classification/`, `transfer/`, `fewshot/`, `forecasting/` |
| `docs/` | Reports (`reports/`) and Arabic explainer PDF (`deliverables/`) | `task4..10` reports, `Irrigation-explainer-arabic-almarai-v7-validated.pdf` |
| `archive/` | Legacy/uncorrected backups retained for auditability | `task7_fewshot_legacy/` |

---

## Design Decisions

1. **No Web / Streamlit Layer**: Per project constraints (`ANTIGRAVITY.md`), all Stage 2 alerting and advisory logic is exposed as pure Python functions and CLI subcommands in `src/forecasting/alerting_engine.py`.
2. **Past-Only Deployed Forecaster**: Future-weather ablation showed negligible MAE gain (`0.0405` vs. `0.0407`), so the deployed LightGBM model uses strictly past spectral lags and past 12-day weather.
3. **Centralized Path Resolution**: `src/config.py` eliminates brittle relative paths across scripts.
4. **Authorship Preservation**: Task 6 (`eval_spatial_temporal.py`, `per_crop_diagnostics.py`, `plot_transfer_figures.py`, `06_transfer_evaluation.ipynb`, `task6_findings.md`) is Farida's work and retains full attribution.
