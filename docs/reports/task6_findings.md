# Task 6 — Findings per direction (Spatial & Temporal Transfer)

Sources: `transfer_results.csv`, `temporal_results.csv`, `temporal_within_year.csv`, `transfer_results_class_counts.csv`, `transfer_per_crop.csv` (HistGradientBoosting, RICH, Task 5 configuration, seed 42). All of them are produced by `src/eval_spatial_temporal.py` and `src/per_crop_diagnostics.py`; the scores reproduce the earlier notebook run exactly.
Every test set has at least 85 fields, so no direction falls under the "hint, not a result" threshold of 30.
Class counts come from `*_class_counts.csv`. Field counts per crop are capped at 100 by the sampling design, so class balance here is a sampling choice, not the natural crop mix.

## Reference: within-region spatial (west <-> east, mean of both directions)

| Region | Summer | Winter |
|---|---|---|
| MLL | 0.98 (maize, vegetables) | 0.91 (clover, vegetables, wheat) |
| SGZ | 0.91 (cotton, maize, rice, vegetables) | 0.91 (clover, sugarbeet, wheat) |
| ZAN | 0.64 (cotton, maize, rice, vegetables) | 0.92 (clover, vegetables, wheat) |

Neighbouring-field generalisation is strong everywhere except ZAN summer, which is weak even inside its own region (0.59 west->east, 0.69 east->west). Any direction that ends in ZAN summer has a low ceiling.

## Transfer between the Delta regions

**ZAN -> SGZ, winter (0.92) and SGZ -> ZAN, winter (0.94): survive.** They match the within-region references (0.91 and 0.92). Per-crop F1 for ZAN -> SGZ is 0.90 clover, 0.97 sugarbeet, 0.89 wheat. The class set is clover, sugarbeet, wheat, because SGZ has only 1 winter vegetables field; the claim says nothing about winter vegetables.

**ZAN -> SGZ, summer (0.45): collapse.** Per-crop F1: cotton 0.75, maize 0.73, rice 0.23, vegetables 0.09. Of 100 SGZ rice fields, 76 are predicted as vegetables; of 45 SGZ vegetables, 29 are predicted as maize. The loss against the SGZ reference (0.91) is 0.46.

**SGZ -> ZAN, summer (0.47): collapse.** Per-crop F1: cotton 0.47, maize 0.91, rice 0.52, vegetables 0.00. Of 88 ZAN rice fields, 39 become cotton; 33 of 70 ZAN vegetables become cotton and 36 become rice. The loss against the ZAN reference (0.64) is 0.17, smaller because ZAN summer is hard even in-region.

Reading for both summer directions: maize transfers, and vegetables (the most heterogeneous class) and rice do not. The East and North Delta summer curves of the same crop differ more than the winter ones do.

## Transfer to Mallawi (Upper Egypt smallholdings)

Cotton and rice are absent from Mallawi in summer (a 2-class problem, maize 100 vs vegetables 70) and sugarbeet is absent in winter. Mallawi winter has only 18 clover fields. In-region references are high (0.98 summer, 0.91 winter), so the Mallawi classes are separable on their own: the collapse below is a domain shift, not a hard problem.

**SGZ -> MLL, summer (0.37): collapse.** The model predicts maize for all 170 fields. 0.37 is exactly the score of a majority-class predictor here, and balanced accuracy is 0.50.

**ZAN -> MLL, summer (0.63): partial.** Maize F1 0.75, vegetables 0.52 (40 of 70 vegetables predicted as maize).

**ZAN+SGZ -> MLL, summer (0.67): partial, small gain.** 67 of 100 maize and 48 of 70 vegetables correct. It is only 0.04 above ZAN alone, while SGZ alone predicts a single class, so extra Delta data does not remove the shift.

**ZAN -> MLL, winter (0.29), ZAN+SGZ -> MLL, winter (0.30): collapse.** The model predicts wheat for almost everything: wheat F1 0.88, clover 0 (0 of 18 correct), vegetables 0. For ZAN training, 67 of 70 Mallawi vegetables are predicted as clover, and for ZAN+SGZ training 69 of 70. Balanced accuracy 0.32 and 0.33 is at or below the 1/3 chance level for three classes.

**SGZ -> MLL, winter (0.45): collapse, 2 classes only.** Clover and wheat; vegetables are dropped because SGZ has 1 winter vegetables field. All 18 clover fields are predicted as wheat; balanced accuracy 0.49, about chance. Note that 0.45 is on a different class set from the other two winter MLL cells.

Likely reason (the confusion matrices support it, the cause is still a hypothesis): Mallawi winter curves for clover and vegetables do not match the Delta curves of those crops (planting dates, fragmentation, mixed pixels at 20 m), so the model falls back on the one crop whose curve is the same everywhere, wheat. With 18 clover fields, the clover F1 is also noisy.

Read for the claim: the classifier works in the Delta, for winter without any local labels. It does not yet work in Upper Egypt without local labels. This is the case for the few-shot calibration of Task 7.

## Temporal (train 2024 summer, test 2023 summer)

| Region | Within-year (same classes) | Cross-year | Drop | Classes |
|---|---|---|---|---|
| SGZ | 0.87 | 0.85 | -0.02 | cotton, maize, rice (vegetables dropped: only 4 fields in 2023) |
| MLL | 0.98 | 0.81 | -0.16 | maize, vegetables |

**SGZ: almost no loss.** **MLL: a decline, not a collapse.** Neither shows the model learning the season instead of the crop. No year feature enters the model (printed feature list, `year in features? False`).

## Hand-off

**To Task 7 (few-shot).** Zero-shot starting points to beat: MLL summer 0.63 (ZAN) and 0.67 (ZAN+SGZ), MLL winter 0.29 to 0.30 with 3 classes. Delta winter needs no calibration labels. SGZ -> MLL summer is a one-class predictor and should not be used as a baseline without saying so. Summer vegetables and rice are the classes to watch in the Delta summer directions.

**To Task 10 (alerting).** Stage 1 crop labels are trustworthy zero-shot only for Delta winter (clover, sugarbeet, wheat). For Mallawi, a predicted crop should carry a low-confidence flag until calibrated, and this affects the predicted-crop path of the Stage 2 forecaster.

## Caveats to state in the report

- `MIN_FIELDS = 5` (a crop needs at least 5 fields on each side) is the Task 6 owner's choice and needs team approval.
- Macro F1 on 2 or 3 classes has a high chance floor; read it with balanced accuracy and `n_classes_evaluated`. Matrix cells are not on the same class set.
- Leak detection uses `(area, location_id)`. In `features_*.csv`, `location_id` is a plain integer, unique inside each area only, so the script's pixel-level check (parsing region, row, column from the id) is skipped. Whether the 2023 fields are the same physical fields as 2024 can only be checked with row and col from `fields_2024.csv` and `fields_2023.csv`, which were not available; 2023 ids start at 2000 and do not collide with 2024 ids. This stays an open question for the team.
- The per-crop numbers come from one run with seed 42; the small classes (Mallawi clover, 18 fields) are noisy.
