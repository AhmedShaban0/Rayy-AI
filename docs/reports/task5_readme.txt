Task 5 - Crop Classification Models & Algorithm Comparison
===========================================================

FILES IN THIS SET
1. train_classifiers.py            the training script (CLI, one command per run)
2. results_classification.csv      results for 7 crops, one row per fold
3. results_classification_6class.csv  results for 6 crops (sugarbeet dropped)
4. Task_5_train_classifiers.ipynb  notebook that runs the script end to end
5. headline_macro_f1.png           macro F1 per model / feature set
6. confusion_HistGradientBoosting_RICH.png  best model confusion matrix

HOW TO RUN
  python src/train_classifiers.py --features features_2024.csv --out results/ --classes 7
  python src/train_classifiers.py --features features_2024.csv --out results_6class/ --classes 6 --drop sugarbeet
  python src/train_classifiers.py --diagnostics --results results/ --out results/details/

The script looks for features_2024.csv, fields_2024.csv and class_balance.csv
next to each other (or pass --fields / --class-balance explicitly).

WHAT IT DOES
- Trains RandomForest, ExtraTrees and HistGradientBoosting, each on BASE9 (9
  curve features) and RICH (28 features), same grouped 5-fold split.
- Trained on features_2024.csv only. features_2023.csv is not used for training.
- RICH is a fixed 28-name list with an assert, so the inputs cannot drift.
- Writes results_classification.csv with one row per fold and the columns:
  model, featureset, classset, fold, n_train, n_test, n_groups_train,
  n_groups_test, macro_f1, balanced_accuracy, accuracy, macro_precision,
  macro_recall.

HEADLINE NUMBERS (5-fold mean, 7 crops)
  HistGradientBoosting RICH   macro F1 0.947
  ExtraTrees           RICH   macro F1 0.939
  RandomForest         RICH   macro F1 0.918
  HistGradientBoosting BASE9  macro F1 0.820
  ExtraTrees           BASE9  macro F1 0.828
  RandomForest         BASE9  macro F1 0.811

RICH beats BASE9 by about 0.11 macro F1 for every model. 6 crops gives
0.942 for the best model.

NOTE FOR THE REPORT
The grouped split does not actually group: location_id is unique per row, so
StratifiedGroupKFold behaves as plain stratified 5-fold. If real grouping is
wanted, the keys are area/block or row/col in fields_2024.csv.
