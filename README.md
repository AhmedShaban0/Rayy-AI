<p align="center">
  <img src="web/public/logo/rayy_ai_logo_dark.svg" alt="Rayy AI Logo" height="82" />
</p>

<h1 align="center">Rayy AI — When Will the Field Get Thirsty?</h1>

<p align="center">
  <strong>Satellite-based crop classification, next-pass moisture-change (ΔNDMI) forecasting, uncertainty-aware irrigation alerting, and a full-stack Arabic/English web platform for Egyptian agriculture.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.12%2B-0277BD?style=flat-square&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/FastAPI-Backend-00A669?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React%20%2B%20Vite-Tailwind%20%2B%20Leaflet-0693C9?style=flat-square&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/ML-LightGBM%20%2B%20HistGB%20%2B%20SHAP-0B1528?style=flat-square" alt="ML" />
  <img src="https://img.shields.io/badge/Data-Sentinel--2%20L2A%20%2B%20FAO%20WaPOR%20%2B%20Open--Meteo-008F7A?style=flat-square" alt="Data" />
  <img src="https://img.shields.io/badge/Tests-12%2F12%20Passing-00A669?style=flat-square" alt="Tests" />
</p>

<p align="center">
  <img src="web/public/images/hero-nile-fields.jpg" alt="Rayy AI Egyptian Nile Delta Satellite Monitoring" width="100%" />
</p>

---

## Overview

**Rayy AI** monitors agricultural fields across **Zankalon (ZAN — Sharqia)**, **Side Ghazi (SGZ — Kafr El-Sheikh)**, and **Mallawi (MLL — Minya)** — plus **live AI transfer forecasting for 10+ additional Egyptian governorates** (Dakahlia, Beheira/Nubaria, Fayoum, Beni Suef, Assiut, Sohag, Qena, Ismailia, New Delta, and Toshka).

Using **Sentinel-2 L2A** optical/moisture indices (`NDVI`, `NDRE`, `NDMI`, `MSI`), **FAO WaPOR** crop labels, and **Open-Meteo** weather data, the platform runs a strictly causal, classical tabular ML pipeline (zero data leakage, zero deep learning black boxes):

| Component | Headline Result |
| :--- | :--- |
| **Dataset** | **1,525 fields** in 2024 (`ZAN 542`, `SGZ 625`, `MLL 358`) + **377 fields** in 2023 (**50,759** causal forecast pairs) |
| **Stage 1 — Crop Classification** | Grouped 5-fold CV Macro F1 **`~0.945`** (`HistGradientBoosting` on rich phenological curve features) |
| **Stage 1 — Few-Shot Domain Adaptation** | Shift-Aware Daumé III FEDA @ 20% labels: **MLL `0.570 → 0.874` (+30.4%)**, **SGZ `0.904`**, **ZAN `0.832`** |
| **Stage 2 — ΔNDMI Ensemble Forecaster** | Past-Only Ensemble (`LGBM-L1 + LGBM-L2 + HistGB-L1`): Grouped MAE **`0.0377`**, Skill **`0.445`** vs. persistence (`0.0680`), R² **`0.646`** |
| **Stage 2 — Cross-Year Transfer (2024 → 2023)** | Summer forecast skill: **SGZ `0.309`**, **MLL `0.339`** |
| **Sharp-Drying Event Classifier** | Dedicated `LGBMClassifier` (`ΔNDMI < -0.10`): **F1 `0.690`** (`Precision 0.722`, `Recall 0.661`) |
| **Uncertainty & Safety Guards** | **90% Split Conformal** prediction intervals + **Causal Harvest/Senescence Guard** (`99.97%` alert agreement under honest OOF predicted crops) |

---

## System Architecture

```mermaid
flowchart LR
    subgraph S0["Stage 0: Satellite & Weather Ingestion"]
        S2["Sentinel-2 L2A<br/>NDVI · NDRE · NDMI · MSI"]
        WP["FAO WaPOR<br/>Crop Labels & Polygons"]
        WX["Open-Meteo<br/>Historical & Live 7d Weather"]
    end

    subgraph S1["Stage 1: Crop Classification"]
        FE["Phenology & Curve Features<br/>features_2024.csv"]
        CLF["HistGradientBoosting<br/>+ Shift-Aware FEDA"]
    end

    subgraph S2P["Stage 2: Moisture Forecasting & Alerting"]
        PAIRS["50,759 Causal Pairs<br/>38 Past-Only Features"]
        ENS["Past-Only Ensemble<br/>LGBM-L1/L2 + HistGB + Event Clf"]
        UNC["90% Split Conformal<br/>TreeSHAP + Days-to-Thirst<br/>+ Causal Harvest Guard"]
    end

    subgraph APP["Rayy AI Full-Stack Platform"]
        API["FastAPI Backend<br/>api/main.py"]
        WEB["React + Vite + Leaflet UI<br/>Arabic RTL & English LTR<br/>Farmer Mode & Engineer Pro"]
    end

    S2 & WP & WX --> FE --> CLF
    S2 & WX & CLF --> PAIRS --> ENS --> UNC --> API --> WEB
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the complete file map and [DESIGN.md](DESIGN.md) for the Rayy AI brand design system.

---

## Rayy AI Web Platform Features

<table>
  <tr>
    <td width="50%">
      <img src="web/public/images/feature-satellite-scan.jpg" alt="Satellite Spectral Scanning" />
    </td>
    <td width="50%">
      <img src="web/public/images/feature-farmer-mobile.jpg" alt="Farmer Mobile Experience" />
    </td>
  </tr>
  <tr>
    <td><strong>Geospatial Field Boundaries & Forecasting</strong></td>
    <td><strong>Built for Farmers & Agronomists Alike</strong></td>
  </tr>
</table>

The full-stack web app (`api/` + `web/`) exposes **13 end-to-end features** across a clean multi-page UI with a **60fps Animated Logo Splash Screen**, **Role Onboarding (Farmer vs. Agronomist Pro)**, **Arabic RTL / English LTR**, and **Light / Dark Mode**:

1. **Interactive Field Boundaries Stress Map (`/map`)** — Region-first picker (ZAN / SGZ / MLL + 10 live Egyptian governorates), Esri Satellite / Street toggle, polygon parcel boundaries color-coded by status (`Urgent`, `Monitor`, `Healthy`, `Harvest Guard`), and an animated **2024 Time Slider**.
2. **Draw Your Own Field Anywhere in Egypt (`/map`)** — Drop a pin, draw a polygon (auto-computes area in Feddan), or upload `.geojson` to run live Open-Meteo + Rayy AI forecasting anywhere in Egypt.
3. **3-Tab Field Intelligence Drawer** — Click any parcel for:
   - **Decision & Irrigation:** Clear action call, Days-to-Thirst countdown, adjustable Feddan/Pump/Method runtime, 1-click **Arabic WhatsApp Alert**, **Plain-Language TreeSHAP Drivers**, and **Crop Label Correction (FEDA)**.
   - **Forecast & What-If Simulator:** Interactive **Days-to-Thirst Curve + 90% Conformal Band**, live **What-If Climate & Delay Sliders** (`ΔTemp`, `Extra Rain`, `ET0 Multiplier`, `Pass Delay`), and Sentinel-2 `NDMI/NDVI` history.
   - **Weather, Peers & Irrigation History:** **7-Day Live Open-Meteo Heatwave Overlay**, **Neighbor / Peer Benchmarking** percentile, and **Auto-Detected Irrigation Events** (`last irrigation date` & `average interval`).
4. **Agronomist Priority Queue (`/queue`)** — Ranked list of thirstiest fields with search, status filtering, 1-click **CSV / Excel Export**, and instant WhatsApp dispatch.
5. **Smart Irrigation & Water Savings Calculator (`/calculator`)** — Supports **Feddan / Qirat / m²**, compares **Flood (55%) vs. Sprinkler (75%) vs. Drip (90%)** for water volume ($m^3$), pump minutes, and seasonal diesel EGP savings, alongside the regional **Smart Scheduling Water Savings KPI**.
6. **Farmer Alert Channels & Few-Shot FEDA Monitor (`/alerts`)** — WhatsApp Click-to-Send & Webhook-ready subscription manager + live regional **Human-in-the-Loop FEDA** label collection progress.

---

## Scientific Results & Visualizations

### Stage 1 — Crop Classification, Spatial Transfer & Shift-Aware FEDA

<table>
  <tr>
    <td width="50%">
      <img src="outputs/figures/classification/headline_macro_f1.png" alt="Crop Classification Macro F1" />
      <p align="center"><em>Headline Macro F1 across classifiers & feature sets (~0.945 HistGB)</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/classification/confusion_HistGradientBoosting_RICH.png" alt="Confusion Matrix" />
      <p align="center"><em>Grouped 5-fold confusion matrix (Rich phenology features)</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="outputs/figures/transfer/transfer_matrix.png" alt="Spatial Transfer Matrix" />
      <p align="center"><em>Cross-region spatial transfer matrix (Task 6 — Farida)</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/fewshot/fewshot_comparison_before_after.png" alt="Shift-Aware FEDA Improvement" />
      <p align="center"><em>Shift-Aware FEDA domain adaptation: MLL +30.4%, SGZ +4.7%</em></p>
    </td>
  </tr>
</table>

### Stage 2 — ΔNDMI Forecasting, Conformal Intervals, Days-to-Thirst & TreeSHAP

<table>
  <tr>
    <td width="50%">
      <img src="outputs/figures/forecasting/days_to_thirst_example.png" alt="Days to Thirst Curve" />
      <p align="center"><em>Days-to-Thirst trajectory with 90% Split Conformal band</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/forecasting/conformal_intervals.png" alt="Conformal Intervals" />
      <p align="center"><em>Region-calibrated Split Conformal prediction coverage (~90%)</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="outputs/figures/forecasting/shap_global_importance.png" alt="Global TreeSHAP Importance" />
      <p align="center"><em>Exact TreeSHAP global moisture-change drivers</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/forecasting/alert_calibration.png" alt="Alert Calibration" />
      <p align="center"><em>Sharp-drying alert precision-recall & threshold calibration</em></p>
    </td>
  </tr>
</table>

---

## Quickstart

### 1. Install Dependencies

```bash
pip install -r requirements.txt
cd web && npm install
```

### 2. Launch the Full-Stack Rayy AI Platform

**Option A — One-command launcher (Windows PowerShell):**
```powershell
.\start_rayy_ai.ps1
```

**Option B — Run Backend & Frontend separately:**
```bash
# Terminal 1: FastAPI Backend (http://127.0.0.1:8000/docs)
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000

# Terminal 2: React Web App (http://127.0.0.1:5173)
cd web
npm run dev
```

### 3. Run ML Pipeline & Inference CLI

```bash
# Build ΔNDMI forecast pairs & baselines (Task 8)
python src/forecasting/build_forecast_pairs.py

# Train Past-Only ΔNDMI Ensemble & Event Classifier (Task 9)
python src/forecasting/train_ndmi_forecaster.py

# Alerting engine self-test & threshold sweep (Task 10)
python src/forecasting/alerting_engine.py selftest
python src/forecasting/alerting_engine.py sweep

# Split Conformal Intervals, Exact TreeSHAP & Error Diagnostics
python src/forecasting/diagnostics_and_uncertainty.py

# End-to-End Inference CLI (Days-to-Thirst + Priority Ranking)
python src/predict.py field --field-id 287 --plot outputs/figures/forecasting/days_to_thirst_example.png
python src/predict.py rank --region ALL --top 20
```

### 4. Run Automated Test Suite (12/12 Tests)

```bash
python -m unittest discover -s tests -v
```

---

## Project Structure

```text
Rayy-AI/
├── README.md                  # Project overview, visuals & quickstart
├── ARCHITECTURE.md            # Pipeline architecture & file map
├── DESIGN.md                  # Rayy AI brand colors, typography & UI tokens
├── requirements.txt           # Python ML + FastAPI dependencies
├── start_rayy_ai.ps1          # One-click launcher for FastAPI + React
├── api/
│   └── main.py                # FastAPI REST backend serving all 13 features
├── web/                       # React + Vite + Tailwind + Leaflet platform
│   ├── public/                # Official Rayy AI SVG logos & bespoke imagery
│   └── src/
│       ├── pages/             # LandingPage.jsx
│       └── components/        # StressMapView, FieldDrawer, PriorityQueue, Calculator, Alerts, SplashLoader, RoleSelection
├── src/
│   ├── config.py              # Centralized filesystem paths
│   ├── predict.py             # End-to-end Stage 1 -> Stage 2 inference CLI
│   ├── ingestion/             # Stage 0: WaPOR sampling, Sentinel-2 & weather ingest
│   ├── classification/        # Stage 1: EDA, classifiers, transfer eval (Farida), Shift-Aware FEDA
│   └── forecasting/           # Stage 2: pairs, ensemble forecaster, alerting engine, advanced analytics
├── models/                    # Serialized models (crop_model.joblib, forecast_model.joblib, conformal_quantiles.json)
├── data/processed/            # Canonical datasets & 50,759 forecast pairs
├── notebooks/                 # Numbered Jupyter notebooks (00 master -> 06 transfer eval)
├── outputs/                   # Publication figures & evaluation tables by stage
├── docs/                      # Task 4–10 technical reports & Arabic explainer PDF
└── tests/                     # Automated pipeline & analytics unit tests (12 tests)
```

---

## Task & Milestone Status

| Task | Scope | Status | Primary Location |
| :--- | :--- | :---: | :--- |
| **1** | WaPOR sampling, Sentinel-2 & weather merge | Done | `src/ingestion/`, `notebooks/01_data_merging.ipynb` |
| **2** | Base-9 seasonal curve features | Done | `notebooks/02_curve_features_base9.ipynb` |
| **3** | Rich phenological feature engineering | Done | `notebooks/03_rich_feature_engineering.ipynb` |
| **4** | EDA & preprocessing documentation | Done | `src/classification/eda_and_docs.py`, `docs/reports/task4_*.md` |
| **5** | Crop classification models | Done | `src/classification/train_classifiers.py` |
| **6** | Spatial & temporal transfer evaluation (**Farida**) | Done | `src/classification/eval_spatial_temporal.py`, `docs/reports/task6_findings.md` |
| **7** | Shift-Aware FEDA few-shot domain adaptation | Done | `src/classification/fewshot_domain_adaptation.py` |
| **8** | ΔNDMI forecast pairs & baselines | Done | `src/forecasting/build_forecast_pairs.py` |
| **9** | Past-Only ΔNDMI Ensemble & Event Classifier | Done | `src/forecasting/train_ndmi_forecaster.py` |
| **10** | Alerting engine, Causal Harvest Guard, Conformal & TreeSHAP | Done | `src/forecasting/alerting_engine.py`, `diagnostics_and_uncertainty.py` |
| **11** | Advanced Analytics + FastAPI + Rayy AI Full-Stack Web App | Done | `src/forecasting/advanced_analytics.py`, `api/`, `web/` |
