# Exploratory Data Analysis Report

## 1. Seasonal Curves Analysis (NDVI & NDMI)
- **Crop Windows:** Wheat and Clover share a winter window and peak around the same time. Rice and Cotton are summer crops; Rice peaks earlier while Cotton has a longer, flatter plateau.
- **Regional Differences:** The Delta regions (MLL, SGZ) have smoother and denser curves compared to ZAN, due to differences in field sizes and satellite pass frequencies.
- **Confusing Classes:** Some crops (e.g., Maize and Vegetables in certain regions) look identical in their NDVI signatures, which means the classifier in Task 5 will likely confuse them.

## 2. Class Balance & Weak Classes
- **Imbalance Correction:** The dataset is **not perfectly balanced**. We observed severe imbalances in certain region-season combinations, where some crops have only 1 field, while others have up to 18 fields.
- **Action:** We flagged these rare classes (`is_weak_class = True` where fields < 5). The final report will not print per-class F1 scores for these, as they are anecdotal and not statistically significant.

## 3. Data Gaps & Coverage
- **Gap Distribution:** The gap distribution plot (generated from the coverage file) shows the longest gap per region-season. ZAN winter has the largest gaps (up to 45 days), which is a critical limitation to consider for the forecasting model in Stage 2.
