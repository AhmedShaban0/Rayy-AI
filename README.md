<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="web/public/logo/rayy_ai_logo_dark.svg" />
    <source media="(prefers-color-scheme: dark)" srcset="web/public/logo/rayy_ai_logo_white.svg" />
    <img src="web/public/logo/rayy_ai_logo_white.svg" alt="Rayy AI Logo" height="86" />
  </picture>
</p>

<h1 align="center">Rayy AI — When Will the Field Get Thirsty?</h1>

<p align="center">
  <strong>Satellite-based crop classification, next-pass moisture-change (ΔNDMI) forecasting, uncertainty-aware irrigation alerting, and a full-stack Arabic/English web platform for Egyptian agriculture.</strong>
</p>

<p align="center">
  <a href="https://rayy-ai.vercel.app/"><img src="https://img.shields.io/badge/🌐_Live_Website-rayy--ai.vercel.app-00A669?style=for-the-badge" alt="Live Website" /></a>
  <a href="https://rayy-ai.vercel.app/map"><img src="https://img.shields.io/badge/🛰️_Satellite_Stress_Map-Explore_Now-0277BD?style=for-the-badge" alt="Satellite Stress Map" /></a>
  <a href="https://rayy-ai.vercel.app/calculator"><img src="https://img.shields.io/badge/💧_Water_%26_Fuel_Calculator-Try_Live-0B1528?style=for-the-badge" alt="Water Calculator" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.12%2B-0277BD?style=flat-square&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/FastAPI-REST%20API-00A669?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React%20%2B%20Vite-Tailwind%20%2B%20Leaflet-0693C9?style=flat-square&logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/ML-LightGBM%20%2B%20HistGB%20%2B%20TreeSHAP-0B1528?style=flat-square" alt="ML" />
  <img src="https://img.shields.io/badge/Data-Sentinel--2%20L2A%20%2B%20FAO%20WaPOR%20%2B%20Open--Meteo-008F7A?style=flat-square" alt="Data" />
  <img src="https://img.shields.io/badge/Tests-12%2F12%20Passing-00A669?style=flat-square" alt="Tests" />
</p>

<p align="center">
  <img src="docs/banners/rayy_ai_hero_poster.jpg" alt="Rayy AI — When Will the Field Get Thirsty? Poster" width="100%" />
</p>

> 🌐 **Try the Live Web Platform:** **[https://rayy-ai.vercel.app](https://rayy-ai.vercel.app/)** — Interactive Arabic/English Satellite Stress Map, Draw-Your-Own-Field across Egypt, What-If Climate Simulator, Priority Queue, and Feddan Water & Diesel Savings Calculator.

---

## Table of Contents

- [1. Problem & Motivation](#1-problem--motivation)
- [2. Data Sources & Study Regions](#2-data-sources--study-regions)
- [3. End-to-End ML Pipeline & How Prediction Works](#3-end-to-end-ml-pipeline--how-prediction-works)
- [4. Exploratory Data Analysis & Crop Phenology](#4-exploratory-data-analysis--crop-phenology)
- [5. Stage 1 — Crop Classification, Transfer & Shift-Aware FEDA](#5-stage-1--crop-classification-transfer--shift-aware-feda)
- [6. Stage 2 — ΔNDMI Forecasting, Conformal Intervals & Explainability](#6-stage-2--δndmi-forecasting-conformal-intervals--explainability)
- [7. Alerting Engine, Causal Harvest Guard & FAO-56 Advisory](#7-alerting-engine-causal-harvest-guard--fao-56-advisory)
- [8. Rayy AI Full-Stack Web Platform & API](#8-rayy-ai-full-stack-web-platform--api)
- [9. Quickstart & CLI Reference](#9-quickstart--cli-reference)
- [10. Project Structure](#10-project-structure)

---

## 1. Problem & Motivation

Agriculture consumes over **80% of Egypt's freshwater resources**, yet most smallholder fields still rely on fixed-calendar flood irrigation rather than actual canopy moisture demand. Irrigating too early wastes water and diesel fuel; irrigating too late triggers irreversible crop stress and yield loss.

**Rayy AI** solves this end-to-end using strictly causal, explainable classical tabular ML — **zero ground sensors required**:
- **Stage 1 (Crop Classification):** Identifies the crop growing in each parcel from seasonal Sentinel-2 spectral curves (`~0.945` Macro F1) and adapts to unseen Egyptian regions with minimal labels via **Shift-Aware Daumé III FEDA** (`+30.4%` gain on Mallawi).
- **Stage 2 (Moisture Stress Forecasting):** Forecasts next-pass canopy moisture change ($\Delta\text{NDMI}$) and sharp-drying event probability from strictly past observations (`MAE 0.0377`, `Skill 0.445` over persistence), wrapped in **90% Split Conformal prediction intervals**, **Exact TreeSHAP drivers**, and a **Causal Harvest Guard** that prevents false alarms during crop senescence.
- **Full-Stack Platform:** Translates ML outputs into an interactive **Arabic RTL / English LTR** web platform with satellite parcel boundaries, **Draw-Your-Own-Field across all of Egypt**, **What-If Climate Simulator**, **Feddan/Drip Water & Diesel Savings Calculator**, and **1-Click Arabic WhatsApp Alerts**.

---

## 2. Data Sources & Study Regions

<p align="center">
  <img src="docs/banners/rayy_ai_data_sources.jpg" alt="Rayy AI Data Sources Infographic" width="100%" />
</p>

### Benchmark Dataset Summary

| Region | Governorate | Agro-Ecological Zone | 2024 Fields | 2023 Fields | Key Crops |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **ZAN** | Zankalon (Sharqia) | Eastern Nile Delta | **542** | 120 | Wheat, Maize, Rice, Clover, Vegetables |
| **SGZ** | Side Ghazi (Kafr El-Sheikh) | Northern Nile Delta | **625** | 137 | Rice, Sugarbeet, Clover, Cotton, Wheat |
| **MLL** | Mallawi (Minya) | Middle Egypt | **358** | 120 | Wheat, Maize, Vegetables, Summer Crops |
| **Total** | **3 Core Study Regions** | **+ 10 Live Egypt Governorates** | **1,525** | **377** | **50,759 causal forecast pairs** |

> Beyond the 3 benchmark regions, the **Rayy AI Web Platform** supports live on-demand forecasting for **Dakahlia, Beheira (Nubaria), Fayoum, Beni Suef, Assiut, Sohag, Qena, Ismailia (Salheya), New Delta, and Toshka** using live **Open-Meteo** weather + nearest Sentinel-2 spectral anchors.

---

## 3. End-to-End ML Pipeline & How Prediction Works

<p align="center">
  <img src="docs/banners/rayy_ai_ml_pipeline.jpg" alt="Rayy AI End-to-End ML Pipeline" width="100%" />
</p>

### Step-by-Step Pipeline Walkthrough

1. **Stage 0 · Multi-Source Satellite & Weather Fusion (`src/ingestion/`):**
   - Extracts cloud-masked **Sentinel-2 L2A** optical/moisture time series (`NDVI`, `NDRE`, `NDMI`, `MSI`) at 10–20m resolution per parcel polygon from **FAO WaPOR** (`1,525` fields in 2024 + `377` cross-year fields in 2023).
   - Joins daily **Open-Meteo** meteorological history (`ET0`, `Tmax`, `Tmin`, precipitation) and builds **`50,759` strictly causal consecutive satellite-pass pairs** $(t_0 \to t_1)$ where every feature is computed strictly at or before $t_0$ — **zero future data leakage**.
2. **Stage 1 · Crop Classification & Shift-Aware FEDA (`src/classification/`):**
   - Aggregates seasonal phenology & curve-shape features per field (`features_2024.csv`) and trains a grouped 5-fold `HistGradientBoosting` classifier (`~0.945` Macro F1).
   - When deploying to an unseen agro-ecological region (e.g., Nile Delta → Middle Egypt / Mallawi), applies **Shift-Aware Daumé III FEDA** with adaptive shrinkage to bridge domain shift using just **20% target-region labels**.
3. **Stage 2 · Strictly Causal ΔNDMI Forecasting (`src/forecasting/`):**
   - Engineers **38 past-only features** (red-edge stress `NDRE`, drying velocity $d\text{NDMI}/dt$, moisture acceleration, causal running-peak phenology ratios, canopy-moisture coupling, 12-day water balance, and gap-scaled $ET_0$).
   - Runs a weighted boosting ensemble (`0.45 LGBM-L1 + 0.35 LGBM-L2 + 0.20 HistGB-L1`) alongside a dedicated sharp-drying (`ΔNDMI < -0.10`) `LGBMClassifier` (`F1 0.690`).
4. **Stage 3 · Uncertainty, Safety & Decision Platform (`api/` + `web/`):**
   - Wraps every forecast in region-calibrated **90% Split Conformal prediction intervals**, filters harvest senescence via the **Causal Harvest Guard**, computes **Exact TreeSHAP** drivers, and translates outputs into **FAO-56 pump hours, water/diesel savings, and Arabic/English WhatsApp alerts** on **[rayy-ai.vercel.app](https://rayy-ai.vercel.app/)**.

```mermaid
flowchart LR
    subgraph S0["Stage 0 · Satellite & Weather Ingestion"]
        S2["Sentinel-2 L2A<br/>NDVI · NDRE · NDMI · MSI"]
        WP["FAO WaPOR<br/>Crop Labels & Polygons"]
        WX["Open-Meteo API<br/>Past 12d + Live 7d Weather"]
    end

    subgraph S1["Stage 1 · Crop Classification"]
        FE["Phenology & Curve Features<br/>features_2024.csv"]
        CLF["HistGradientBoosting<br/>Macro F1 ~0.945"]
        FEDA["Shift-Aware FEDA<br/>MLL +30.4% · SGZ 90.4%"]
    end

    subgraph S2P["Stage 2 · ΔNDMI Forecasting & Safety"]
        PAIRS["50,759 Causal Pairs<br/>38 Past-Only Features"]
        ENS["Past-Only Ensemble<br/>LGBM-L1/L2 + HistGB + Event Clf"]
        UNC["90% Split Conformal<br/>Causal Harvest Guard<br/>Days-to-Thirst + TreeSHAP"]
    end

    subgraph APP["Stage 3 · Rayy AI Full-Stack Platform"]
        API["FastAPI Backend<br/>api/main.py"]
        WEB["React + Vite + Leaflet UI<br/>Farmer Mode & Engineer Pro<br/>WhatsApp & Cost Calculator"]
    end

    S2 & WP & WX --> FE --> CLF --> FEDA
    S2 & WX & CLF --> PAIRS --> ENS --> UNC --> API --> WEB
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the stage-by-stage file map and [DESIGN.md](DESIGN.md) for the official Rayy AI brand design system.

---

## 4. Exploratory Data Analysis & Crop Phenology

Different crops exhibit distinct seasonal spectral trajectories in **NDVI** (canopy greenness) and **NDMI** (canopy water content), allowing classical tabular models to separate crops cleanly while tracking mid-season irrigation cycles.

<table>
  <tr>
    <td width="50%">
      <img src="outputs/figures/eda/eda_class_balance.png" alt="Class Balance across Regions" />
      <p align="center"><em>Crop distribution across Zankalon, Side Ghazi, and Mallawi (2024)</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/eda/eda_ndmi.png" alt="Seasonal NDMI Distribution" />
      <p align="center"><em>Seasonal NDMI moisture signatures across monitored crops</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="outputs/figures/curves/curves_ZAN_wheat.png" alt="Zankalon Wheat Curves" />
      <p align="center"><em>Zankalon (ZAN) — Winter Wheat NDVI & NDMI phenology curves</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/curves/curves_SGZ_rice.png" alt="Side Ghazi Rice Curves" />
      <p align="center"><em>Side Ghazi (SGZ) — Summer Rice flooded canopy signatures</em></p>
    </td>
  </tr>
</table>

---

## 5. Stage 1 — Crop Classification, Transfer & Shift-Aware FEDA

### How Stage 1 Works & Key Findings
- **In-Region Classification (Grouped 5-Fold CV, zero field leakage):** `HistGradientBoosting` trained on rich phenological curve features achieves **`~0.945` Macro F1**.
- **Cross-Region Spatial Transfer:** Direct zero-shot transfer drops sharply on **Mallawi (`0.570`)** due to climate, phenology timing, and crop-mix domain shift between the Delta and Middle Egypt.
- **Shift-Aware Daumé III FEDA Calibration:** Augmenting feature space into shared + domain-specific components with adaptive shrinkage boosts accuracy dramatically using just **20% target-region labels**:
  - **Mallawi (MLL):** `0.570 → 0.874` (**`+30.4%`**)
  - **Side Ghazi (SGZ):** `0.856 → 0.904` (**`+4.7%`**)
  - **Zankalon (ZAN):** **`0.832`** (Balanced Accuracy **`0.872`**)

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
      <p align="center"><em>Cross-region spatial transfer matrix across Egyptian agro-zones</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/transfer/temporal_drop.png" alt="Temporal Transfer Drop" />
      <p align="center"><em>2024 → 2023 temporal transfer diagnostics</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="outputs/figures/fewshot/fewshot_comparison_before_after.png" alt="Shift-Aware FEDA Comparison" />
      <p align="center"><em>Before vs. After Shift-Aware FEDA domain adaptation</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/fewshot/fewshot_MLL.png" alt="Mallawi Few-Shot Curve" />
      <p align="center"><em>Mallawi (MLL) few-shot calibration learning curve (10 seeds)</em></p>
    </td>
  </tr>
</table>

---

## 6. Stage 2 — ΔNDMI Forecasting, Conformal Intervals & Explainability

### Strictly Causal Past-Only Ensemble
We engineer **38 strictly causal features** (red-edge `NDRE`, daily moisture rates, $\Delta\text{NDMI}$ acceleration, causal running-peak phenology ratios, canopy-moisture coupling, past 12-day water balance, and gap-scaled $ET_0$) across **50,759 field-pass pairs**.

| Evaluation Protocol | Metric | Persistence Baseline | Rayy AI Ensemble | Gain |
| :--- | :--- | :---: | :---: | :---: |
| **Grouped 5-Fold CV (2024)** | MAE / Skill / R² | `0.0680` / `0.000` | **`0.0377` / `0.445` / `0.646`** | **+44.5% skill** |
| **Spatial West → East Split** | Forecast Skill | `0.000` | **`0.391`** | Strong spatial generalization |
| **In-Season 70/30 Forward Split** | Forecast Skill | `0.000` | **`0.228`** | Strictly causal forward skill |
| **Cross-Year 2024 → 2023 Summer** | SGZ / MLL Skill | `0.000` | **`0.309` / `0.339`** | Robust across seasons |
| **Sharp-Drying Events (`ΔNDMI < -0.10`)** | Precision / Recall / F1 | — | **`0.722` / `0.661` / `0.690`** | Dedicated `LGBMClassifier` |
| **Honest OOF Predicted-Crop Gap** | True vs. Pred Crop MAE | `0.03808` vs `0.03808` | **`99.97%` alert agreement** | Zero Stage-1 error cascade |

<table>
  <tr>
    <td width="50%">
      <img src="outputs/figures/forecasting/predicted_vs_actual.png" alt="Predicted vs Actual ΔNDMI" />
      <p align="center"><em>Grouped OOF Predicted vs. Actual ΔNDMI (R² = 0.646, MAE = 0.0377)</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/forecasting/days_to_thirst_example.png" alt="Days to Thirst Trajectory" />
      <p align="center"><em>Multi-horizon Days-to-Thirst curve (+5d to +25d) with 90% Conformal band</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="outputs/figures/forecasting/conformal_intervals.png" alt="Split Conformal Intervals" />
      <p align="center"><em>Region-calibrated 90% Split Conformal prediction coverage</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/forecasting/alert_calibration.png" alt="Alert Calibration" />
      <p align="center"><em>Sharp-drying alert precision-recall & threshold sweep calibration</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="outputs/figures/forecasting/shap_global_importance.png" alt="Global TreeSHAP Importance" />
      <p align="center"><em>Exact TreeSHAP global feature importance across all 50,759 passes</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/forecasting/shap_urgent_field_waterfall.png" alt="Local TreeSHAP Waterfall" />
      <p align="center"><em>Per-field TreeSHAP waterfall (translated into plain Arabic/English in the UI)</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="outputs/figures/forecasting/residuals_by_crop.png" alt="Residuals by Crop" />
      <p align="center"><em>Forecast residual distribution stratified by crop type</em></p>
    </td>
    <td width="50%">
      <img src="outputs/figures/forecasting/error_analysis_breakdown.png" alt="Error Analysis Breakdown" />
      <p align="center"><em>Diagnostic error analysis by region, season, and revisit gap</em></p>
    </td>
  </tr>
</table>

---

## 7. Alerting Engine, Causal Harvest Guard & FAO-56 Advisory

Every satellite pass is converted into an actionable 3-tier decision protected by a **strictly causal (past-only) senescence/harvest guard**:

| Level | Status | Trigger Rule | Harvest Guard Effect | Recommended Action |
| :---: | :--- | :--- | :--- | :--- |
| **3** | 🔴 **Urgent Irrigate** | `pred_d_ndmi < -0.10` OR `P(stress) ≥ 0.45` | Downgraded to Monitor if harvest-stage detected | Inspect & irrigate immediately |
| **2** | 🟡 **Monitor Soon** | `-0.10 ≤ pred_d_ndmi < -0.05` | Annotated (`harvest_guarded = true`) | Prepare irrigation within days |
| **1** | 🟢 **Healthy / Wait** | `pred_d_ndmi ≥ -0.05` and `P(stress) < 0.45` | — | Wait for next Sentinel-2 pass |

- **Causal Harvest Guard:** Triggers only from past observables (`ndvi_cummax ≥ 0.45`, `ndvi_ratio_peak < 0.62`, `d_ndvi_1 < -0.12`, `days_since_ndvi_peak ≥ 20`), raising Hybrid Event F1 from `0.422` (legacy rule) to **`0.624` (`P = 0.731`)**.
- **FAO-56 Pump & Cost Advisory:** Converts crop $K_c$, evaporative demand $ET_0$, field area (Feddan / Qirat / $m^2$), pump diameter (`3"`, `4"`, `5"`), and irrigation method (`Flood 55%` / `Sprinkler 75%` / `Drip 90%`) into pump runtime minutes, water volume ($m^3$), and diesel cost savings (EGP).

---

## 8. Rayy AI Full-Stack Web Platform & API

> 🚀 **Live Deployed App:** **[https://rayy-ai.vercel.app](https://rayy-ai.vercel.app/)** — Try the [Interactive Map](https://rayy-ai.vercel.app/map), [Priority Queue](https://rayy-ai.vercel.app/queue), [Water & Fuel Calculator](https://rayy-ai.vercel.app/calculator), and [WhatsApp Alerts](https://rayy-ai.vercel.app/alerts).

<p align="center">
  <img src="docs/banners/rayy_ai_platform_summary.png" alt="Rayy AI Web Platform at a Glance" width="100%" />
</p>

### Live Platform Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/01_landing.png" alt="Rayy AI Landing Page" />
      <p align="center"><em>Landing Page — Live Egypt Telemetry & Region Quick-Jump (AR/EN + Farmer/Engineer Modes)</em></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/02_stress_map.png" alt="Rayy AI Satellite Stress Map & Field Intelligence Drawer" />
      <p align="center"><em>Satellite Stress Map + Field Intelligence Drawer (Decision, TreeSHAP Drivers & FEDA Feedback)</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/03_priority_queue.png" alt="Rayy AI Irrigation Priority Queue" />
      <p align="center"><em>Agronomist Priority Queue — Ranked Urgent Fields, CSV/Excel Export & 1-Click WhatsApp Alerts</em></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/04_calculator.png" alt="Rayy AI Irrigation & Water Savings Calculator" />
      <p align="center"><em>FAO-56 Irrigation & Water Savings Calculator — Flood vs. Sprinkler vs. Drip (Feddan & EGP)</em></p>
    </td>
  </tr>
</table>

### Platform Pages & User Experience
- **Animated Brand Splash & Role Onboarding:** 60fps vector motion-graphics logo reveal followed by **Farmer Mode** vs. **Agronomist Pro Mode** selection (with distinct role watermarks and tailored views).
- **`/` — Landing Page:** Cinematic hero, live Egypt telemetry strip, and instant region jump cards.
- **`/map` — Field Boundaries Stress Map & Draw-Your-Field:** Region-first selection (`ZAN`, `SGZ`, `MLL` + **10 live Egyptian governorates**), color-coded parcel polygons on Esri Satellite imagery, animated **2024 Time Slider**, **Draw Polygon / Upload GeoJSON**, and a **3-Tab Field Intelligence Drawer** (Decision + Plain-Language TreeSHAP + What-If Simulator + 7-Day Heatwave Overlay + Peer Benchmarking + Auto-Detected Irrigation History + Crop Correction).
- **`/queue` — Agronomist Priority Queue:** Ranked thirsty fields, live search/filtering, **1-click CSV/Excel Export**, and instant WhatsApp alerts.
- **`/calculator` — Smart Irrigation & Water Savings Calculator:** Feddan/Qirat/$m^2$ Flood-vs-Sprinkler-vs-Drip water & diesel cost comparison + Regional Smart Scheduling Water Savings KPI.
- **`/alerts` — WhatsApp Alerts & Few-Shot FEDA Monitor:** Farmer alert subscriptions (WhatsApp / Telegram / SMS webhook-ready) + regional Human-in-the-Loop FEDA calibration progress tracker.

### Key FastAPI Endpoints (`/docs` when running the backend)

| Method | Endpoint | Description |
| :---: | :--- | :--- |
| `GET` | `/api/overview?region=ALL` | Regional KPIs, water savings estimate, crop breakdown & live 7d weather |
| `GET` | `/api/map/fields?region=ZAN&month=latest` | Scored parcel coordinates & status snapshots (powers Map & Time Slider) |
| `GET` | `/api/field/{field_id}` | Full diagnostics: Stage 1, Stage 2, Conformal 90%, TreeSHAP, Peers, Irrigation Events, Weather |
| `POST` | `/api/field/{field_id}/what-if` | Live Stage-2 Ensemble simulation under perturbed temperature, rain, ET0 & gap |
| `POST` | `/api/custom-field` | On-demand satellite & weather forecast for any drawn polygon/pin in Egypt |
| `POST` | `/api/calculator` | FAO-56 Flood vs. Sprinkler vs. Drip water volume, pump runtime & EGP fuel savings |
| `GET` | `/api/priority-queue` & `/export` | Ranked priority queue JSON & downloadable CSV for agronomists |
| `POST` | `/api/feedback` & `/api/alerts/subscribe` | Human-in-the-Loop FEDA label store & farmer alert subscriptions |

---

## 9. Quickstart & CLI Reference

### Install Dependencies
```bash
pip install -r requirements.txt
cd web && npm install
```

### Production Deployment (Vercel + Render)
- **Default (Same-Origin Rewrite):** `web/vercel.json` proxies `/api/*` directly to your Render FastAPI service (`https://<RENDER_APP>.onrender.com/api/*`), avoiding CORS surprises while keeping SPA routing intact.
- **Alternative Env Var:** You can also set `VITE_API_BASE_URL=https://<RENDER_APP>.onrender.com/api` in Vercel Project Settings.
- **Graceful Static Fallback:** If the Render free-tier backend is asleep or unreachable, the site automatically loads the saved 2024 snapshots (`web/public/static-api/`), live Open-Meteo weather, and local browser estimates, and displays an honest banner stating so.

### Local Development — Launch Full-Stack Rayy AI Platform
```powershell
# One-click Windows PowerShell launcher (starts FastAPI :8000 + React Vite :5173)
.\start_rayy_ai.ps1
```
Or run manually in two terminals:
```bash
# Terminal 1 — FastAPI Backend (Swagger UI: http://127.0.0.1:8000/docs)
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — React Web Platform (http://127.0.0.1:5173)
cd web && npm run dev
```

### Run ML Pipeline, CLI Inference & Automated Tests
```bash
# Rebuild ΔNDMI forecast pairs & baselines
python src/forecasting/build_forecast_pairs.py

# Train Past-Only ΔNDMI Ensemble & Event Classifier
python src/forecasting/train_ndmi_forecaster.py

# Run Alerting Engine self-test & threshold sweep
python src/forecasting/alerting_engine.py selftest
python src/forecasting/alerting_engine.py sweep

# Compute Split Conformal Intervals, Exact TreeSHAP & Error Breakdown
python src/forecasting/diagnostics_and_uncertainty.py

# End-to-End Inference CLI
python src/predict.py field --field-id 287 --plot outputs/figures/forecasting/days_to_thirst_example.png
python src/predict.py rank --region ALL --top 20

# Automated Unit & Integrity Test Suite (12/12 tests)
python -m unittest discover -s tests -v
```

---

## 10. Project Structure

```text
Rayy-AI/
├── README.md                  # Full visual guide, results galleries & quickstart
├── ARCHITECTURE.md            # Stage-by-stage data flow & file map
├── DESIGN.md                  # Rayy AI brand palette, typography & UI tokens
├── requirements.txt           # Python ML & FastAPI dependencies
├── start_rayy_ai.ps1          # One-click full-stack launcher
├── api/
│   └── main.py                # FastAPI REST backend serving all 13 features
├── web/                       # React + Vite + Tailwind + Leaflet web platform
│   ├── public/                # Official Rayy AI SVG logos & bespoke photography
│   └── src/
│       ├── pages/             # LandingPage.jsx
│       └── components/        # StressMapView, FieldDrawer, PriorityQueue, Calculator, Alerts, SplashLoader, RoleSelection
├── src/
│   ├── config.py              # Centralized filesystem paths
│   ├── predict.py             # End-to-end Stage 1 -> Stage 2 inference CLI
│   ├── ingestion/             # Stage 0: WaPOR sampling, Sentinel-2 & weather ingest
│   ├── classification/        # Stage 1: EDA, classifiers, transfer evaluation, Shift-Aware FEDA
│   └── forecasting/           # Stage 2: pairs, ensemble forecaster, alerting engine, advanced analytics
├── models/                    # Trained models (crop_model.joblib, forecast_model.joblib, conformal_quantiles.json)
├── data/processed/            # Canonical feature tables & 50,759 forecast pairs
├── notebooks/                 # Interactive analysis & master project notebooks
├── outputs/                   # Publication figures & evaluation tables partitioned by stage
├── docs/
│   ├── banners/               # Custom Rayy AI Hero Poster, Data Sources, Pipeline & Platform Infographics
│   ├── deliverables/          # Arabic explainer PDF
│   └── reports/               # Technical reports & alert calibration docs
└── tests/                     # Automated pipeline & analytics unit tests (12/12 passing)
```
