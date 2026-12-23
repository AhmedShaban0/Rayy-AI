#!/usr/bin/env python3
"""Task 5 - crop classification from seasonal Sentinel-2 curve features.

Three models (RandomForest, ExtraTrees, HistGradientBoosting) are trained on the
2024 field feature table, once on a 9-feature baseline (BASE9) and once on the
28-feature set (RICH), using the same grouped 5-fold split. One run covers one
class set (7 crops, or 6 after dropping a class).

Usage
-----
    python src/train_classifiers.py --features features_2024.csv --out results/ --classes 7
    python src/train_classifiers.py --features features_2024.csv --out results_6class/ \
        --classes 6 --drop sugarbeet
    python src/train_classifiers.py --diagnostics --results results/ --out results/details/

Inputs
------
    --features        features_2024.csv (the 2024 feature table; the only table trained on)
    --fields          data/processed/fields_2024.csv (field metadata, recorded in run_config.json)
    --class-balance   class_balance.csv (class support per area/season/crop; drives --drop
                      validation and the per-crop low-support flag)

Both helper tables are looked up next to the features file, then in
``data/processed/`` under the features file, then under the working directory,
unless a path is passed explicitly.
"""

import argparse
import hashlib
import json
import os
import platform
import sys
import time
from datetime import datetime, timezone

import numpy as np
import pandas as pd

# --------------------------------------------------------------------------- #
# Feature sets
# --------------------------------------------------------------------------- #

# BASE9: the nine curve features used by the baseline model.
BASE9_FEATURES = [
    "peak_ndvi",
    "peak_day",
    "slope_up",
    "slope_down",
    "season_length",
    "n_cuts",
    "ndvi_day60",
    "ndwi_july",
    "curve_var",
]

# Columns that must never enter RICH: identifiers, the label, the season/block
# descriptors and the observation count.
EXCLUDED_COLUMNS = ["location_id", "area", "block", "season", "crop", "n_dates"]

# RICH: exactly 28 numeric feature columns, fixed and written out on purpose so
# the model inputs cannot drift silently.
RICH_FEATURES = [
    "peak_ndvi",
    "peak_day",
    "slope_up",
    "slope_down",
    "season_length",
    "n_cuts",
    "ndvi_day60",
    "ndwi_july",
    "curve_var",
    "n_cuts_raw",
    "plateau_len",
    "ndvi_d30",
    "ndvi_d90",
    "ndvi_d120",
    "ndvi_d150",
    "ndvi_d180",
    "auc",
    "days_above_06",
    "max_rise",
    "ndre_peak",
    "ndre_day60",
    "ndre_var",
    "ndre_mean",
    "ndmi_peak",
    "ndmi_day60",
    "ndmi_var",
    "ndmi_mean",
    "ndmi_min",
]

assert len(RICH_FEATURES) == 28, "RICH must hold exactly 28 feature columns"
assert len(set(RICH_FEATURES)) == 28, "RICH must not repeat a column"
assert not set(RICH_FEATURES) & set(EXCLUDED_COLUMNS), "RICH must not contain an excluded column"
assert set(BASE9_FEATURES) <= set(RICH_FEATURES), "BASE9 must be a subset of RICH"
assert len(BASE9_FEATURES) == 9

TARGET = "crop"
GROUP_COLUMN = "location_id"

# Low-support rule for the per-crop scores: a crop counts as low support when it
# holds fewer fields than an even share of the class set (class_balance.csv), or
# when a fold leaves fewer than 30 test rows for it.
LOW_SUPPORT_MIN_TEST_ROWS = 30

FEATURESETS = {"BASE9": BASE9_FEATURES, "RICH": RICH_FEATURES}

SEED = 42
N_SPLITS = 5
N_CONFIDENCE_BINS = 10
PERMUTATION_REPEATS = 5


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #

def sha256_of(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def resolve_input(explicit_path, filename, search_dirs):
    """Return an absolute path for a helper input, or exit with a clear message."""
    if explicit_path:
        path = os.path.abspath(explicit_path)
        if not os.path.exists(path):
            sys.exit("ERROR: %s not found at %s" % (filename, path))
        return path
    tried = []
    for directory in search_dirs:
        path = os.path.abspath(os.path.join(directory, filename))
        tried.append(path)
        if os.path.exists(path):
            return path
    sys.exit(
        "ERROR: could not find %s. Looked in:\n  %s\n"
        "Pass it explicitly with --%s."
        % (filename, "\n  ".join(tried), filename.replace(".csv", "").replace("_", "-"))
    )


def library_versions():
    versions = {
        "python": sys.version.split()[0],
        "numpy": np.__version__,
        "pandas": pd.__version__,
        "platform": platform.platform(),
    }
    try:
        import sklearn

        versions["scikit-learn"] = sklearn.__version__
    except ImportError:  # pragma: no cover - scikit-learn is a hard requirement
        versions["scikit-learn"] = "missing"
    try:
        import matplotlib

        versions["matplotlib"] = matplotlib.__version__
    except ImportError:  # pragma: no cover
        versions["matplotlib"] = "missing"
    return versions


def build_models():
    """The three classifiers, exactly as the spec fixes them."""
    from sklearn.ensemble import (
        ExtraTreesClassifier,
        HistGradientBoostingClassifier,
        RandomForestClassifier,
    )

    return {
        "RandomForest": RandomForestClassifier(
            n_estimators=50, random_state=SEED, n_jobs=-1
        ),
        "ExtraTrees": ExtraTreesClassifier(
            n_estimators=200, random_state=SEED, n_jobs=-1
        ),
        "HistGradientBoosting": HistGradientBoostingClassifier(
            max_iter=300, learning_rate=0.08, random_state=SEED
        ),
    }


def make_pipeline(model):
    from sklearn.impute import SimpleImputer
    from sklearn.pipeline import Pipeline

    return Pipeline(
        [("imputer", SimpleImputer(strategy="median")), ("model", model)]
    )


def make_folds(X, y, groups):
    """Grouped 5-fold split, computed once per class set and reused by both feature sets."""
    from sklearn.model_selection import StratifiedGroupKFold

    splitter = StratifiedGroupKFold(
        n_splits=N_SPLITS, shuffle=True, random_state=SEED
    )
    return list(splitter.split(X, y, groups=groups))


def confidence_table(confidences, correct, model, featureset, classset, fold):
    """Reliability table: 10 equal-width confidence bins for one fold, or for all folds."""
    edges = np.linspace(0.0, 1.0, N_CONFIDENCE_BINS + 1)
    rows = []
    for index in range(N_CONFIDENCE_BINS):
        low, high = edges[index], edges[index + 1]
        if index == N_CONFIDENCE_BINS - 1:
            mask = (confidences >= low) & (confidences <= high)
        else:
            mask = (confidences >= low) & (confidences < high)
        count = int(mask.sum())
        rows.append(
            {
                "model": model,
                "featureset": featureset,
                "classset": classset,
                "fold": fold,
                "bin": "%.1f-%.1f" % (low, high),
                "bin_lower": round(float(low), 2),
                "bin_upper": round(float(high), 2),
                "count": count,
                "mean_confidence": float(confidences[mask].mean()) if count else float("nan"),
                "observed_accuracy": float(correct[mask].mean()) if count else float("nan"),
            }
        )
    return rows


def plot_confusion(matrix, labels, title, path):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    size = max(5.0, 1.0 + 0.7 * len(labels))
    figure, axes = plt.subplots(figsize=(size + 1.5, size))
    image = axes.imshow(matrix, cmap="Blues")
    figure.colorbar(image, ax=axes, fraction=0.046, pad=0.04)
    axes.set_xticks(range(len(labels)))
    axes.set_yticks(range(len(labels)))
    axes.set_xticklabels(labels, rotation=45, ha="right")
    axes.set_yticklabels(labels)
    axes.set_xlabel("Predicted crop")
    axes.set_ylabel("True crop")
    axes.set_title(title)
    threshold = matrix.max() / 2.0 if matrix.size and matrix.max() > 0 else 0.0
    for row in range(matrix.shape[0]):
        for column in range(matrix.shape[1]):
            value = matrix[row, column]
            axes.text(
                column,
                row,
                "%d" % value,
                ha="center",
                va="center",
                fontsize=8,
                color="white" if value > threshold else "black",
            )
    figure.tight_layout()
    figure.savefig(path, dpi=150)
    plt.close(figure)


# --------------------------------------------------------------------------- #
# Main run
# --------------------------------------------------------------------------- #

def run(args):
    started = time.time()
    from sklearn.base import clone
    from sklearn.metrics import (
        accuracy_score,
        balanced_accuracy_score,
        confusion_matrix,
        f1_score,
        precision_recall_fscore_support,
        precision_score,
        recall_score,
    )

    features_path = os.path.abspath(args.features)
    if not os.path.exists(features_path):
        sys.exit("ERROR: features file not found at %s" % features_path)
    features_dir = os.path.dirname(features_path)
    search_dirs = [
        features_dir,
        os.path.join(features_dir, "data", "processed"),
        os.path.join(os.getcwd(), "data", "processed"),
        os.getcwd(),
    ]
    fields_path = resolve_input(args.fields, "fields_2024.csv", search_dirs)
    balance_path = resolve_input(args.class_balance, "class_balance.csv", search_dirs)

    features = pd.read_csv(features_path)
    fields = pd.read_csv(fields_path)
    class_balance = pd.read_csv(balance_path)

    missing = [column for column in RICH_FEATURES + [TARGET, GROUP_COLUMN] if column not in features.columns]
    if missing:
        sys.exit("ERROR: features file is missing columns: %s" % ", ".join(missing))

    all_classes = sorted(features[TARGET].unique().tolist())
    drop = list(args.drop or [])
    unknown = [name for name in drop if name not in all_classes]
    if unknown:
        sys.exit("ERROR: --drop names not present in the data: %s" % ", ".join(unknown))

    classes = [name for name in all_classes if name not in drop]
    if len(classes) != args.classes:
        sys.exit(
            "ERROR: --classes %d asks for %d classes but the data with --drop %s gives %d (%s)"
            % (args.classes, args.classes, drop or "[]", len(classes), ", ".join(classes))
        )
    classset = "%dclass" % args.classes

    data = features[features[TARGET].isin(classes)].reset_index(drop=True)
    y = data[TARGET].copy()
    groups = data[GROUP_COLUMN].copy()

    # Class support from class_balance.csv, restricted to the classes in this run.
    balance = class_balance[class_balance[TARGET].isin(classes)]
    support_by_crop = balance.groupby(TARGET)["n_fields"].sum().astype(float)
    total_fields = float(support_by_crop.sum())
    class_share = (support_by_crop / total_fields).to_dict() if total_fields else {}
    even_share = 1.0 / len(classes)

    folds = make_folds(data[RICH_FEATURES], y, groups)

    out_dir = os.path.abspath(args.out)
    os.makedirs(out_dir, exist_ok=True)

    print("=" * 78)
    print("Task 5 - crop classification")
    print("=" * 78)
    print("features   : %s (%d rows x %d columns)" % (features_path, len(features), features.shape[1]))
    print("fields     : %s (%d rows)" % (fields_path, len(fields)))
    print("balance    : %s (%d rows)" % (balance_path, len(class_balance)))
    print("class set  : %s - %d classes (%s)" % (classset, len(classes), ", ".join(classes)))
    print("dropped    : %s" % (", ".join(drop) if drop else "none"))
    print("rows used  : %d" % len(data))
    print("groups     : %d unique %s values" % (groups.nunique(), GROUP_COLUMN))
    print("")
    print("BASE9 (%d features): %s" % (len(BASE9_FEATURES), ", ".join(BASE9_FEATURES)))
    print("")
    print("RICH (%d features):" % len(RICH_FEATURES))
    for index, name in enumerate(RICH_FEATURES, start=1):
        print("  %2d. %s" % (index, name))
    print("")
    print("asserted: len(RICH) == 28 and none of %s is in RICH" % ", ".join(EXCLUDED_COLUMNS))
    print("")

    models = build_models()

    classification_rows = []
    per_crop_rows = []
    prediction_frames = []
    confusion_totals = {}
    importances = {}
    reliability_rows = []
    pooled_confidence = {}

    for featureset_name, feature_columns in FEATURESETS.items():
        X = data[feature_columns]
        labels = sorted(y.unique())

        for model_name, model in models.items():
            confusion_total = np.zeros((len(labels), len(labels)), dtype=int)
            fold_importances = []

            for fold_number, (train_idx, test_idx) in enumerate(folds, start=1):
                X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
                y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]

                pipeline = make_pipeline(clone(model))
                pipeline.fit(X_train, y_train)

                predictions = pipeline.predict(X_test)
                probabilities = pipeline.predict_proba(X_test)
                classes_in_order = list(pipeline.named_steps["model"].classes_)
                confidence = probabilities.max(axis=1)
                correct = (predictions == y_test.to_numpy()).astype(float)

                classification_rows.append(
                    {
                        "model": model_name,
                        "featureset": featureset_name,
                        "classset": classset,
                        "fold": fold_number,
                        "n_train": int(len(train_idx)),
                        "n_test": int(len(test_idx)),
                        "n_groups_train": int(groups.iloc[train_idx].nunique()),
                        "n_groups_test": int(groups.iloc[test_idx].nunique()),
                        "macro_f1": float(f1_score(y_test, predictions, average="macro", zero_division=0)),
                        "balanced_accuracy": float(balanced_accuracy_score(y_test, predictions)),
                        "accuracy": float(accuracy_score(y_test, predictions)),
                        "macro_precision": float(precision_score(y_test, predictions, average="macro", zero_division=0)),
                        "macro_recall": float(recall_score(y_test, predictions, average="macro", zero_division=0)),
                    }
                )

                precision, recall, f1, support = precision_recall_fscore_support(
                    y_test, predictions, labels=labels, zero_division=0
                )
                for index, crop in enumerate(labels):
                    share = float(class_share.get(crop, float("nan")))
                    per_crop_rows.append(
                        {
                            "model": model_name,
                            "featureset": featureset_name,
                            "classset": classset,
                            "fold": fold_number,
                            "crop": crop,
                            "precision": float(precision[index]),
                            "recall": float(recall[index]),
                            "f1": float(f1[index]),
                            "support": int(support[index]),
                            "class_share": share,
                            "low_support_flag": bool(
                                share < even_share or support[index] < LOW_SUPPORT_MIN_TEST_ROWS
                            ),
                        }
                    )

                confusion_total += confusion_matrix(y_test, predictions, labels=labels)

                frame = {
                    "model": model_name,
                    "featureset": featureset_name,
                    "location_id": data[GROUP_COLUMN].iloc[test_idx].to_numpy(),
                    "y_true": y_test.to_numpy(),
                    "y_pred": predictions,
                }
                for column_index, crop in enumerate(classes_in_order):
                    frame["prob_%s" % crop] = probabilities[:, column_index]
                frame["fold"] = fold_number
                prediction_frames.append(pd.DataFrame(frame))

                reliability_rows.extend(
                    confidence_table(
                        confidence, correct, model_name, featureset_name, classset, fold_number
                    )
                )
                pooled_confidence.setdefault((model_name, featureset_name), []).append(
                    (confidence, correct)
                )

                if model_name == "HistGradientBoosting":
                    from sklearn.inspection import permutation_importance

                    result = permutation_importance(
                        pipeline,
                        X_test,
                        y_test,
                        scoring="f1_macro",
                        n_repeats=PERMUTATION_REPEATS,
                        random_state=SEED,
                        n_jobs=-1,
                    )
                    fold_importances.append(
                        pd.DataFrame(
                            {
                                "feature": list(X.columns),
                                "importance": result.importances_mean,
                                "importance_std": result.importances_std,
                            }
                        )
                    )
                else:
                    fold_importances.append(
                        pd.DataFrame(
                            {
                                "feature": list(X.columns),
                                "importance": pipeline.named_steps["model"].feature_importances_,
                                "importance_std": np.nan,
                            }
                        )
                    )

            confusion_totals[(model_name, featureset_name)] = (confusion_total, labels)

            combined = pd.concat(fold_importances, ignore_index=True)
            summary = (
                combined.groupby("feature", as_index=False)
                .agg(importance=("importance", "mean"), importance_std=("importance_std", "mean"))
                .sort_values("importance", ascending=False)
                .reset_index(drop=True)
            )
            summary.insert(0, "featureset", featureset_name)
            summary["method"] = (
                "permutation_importance_f1_macro_mean_over_folds"
                if model_name == "HistGradientBoosting"
                else "impurity_importance_mean_over_folds"
            )
            importances.setdefault(model_name, []).append(summary)

            print("done: %-20s %-6s %s" % (model_name, featureset_name, classset))

    # ---- results_classification.csv
    classification = pd.DataFrame(
        classification_rows,
        columns=[
            "model",
            "featureset",
            "classset",
            "fold",
            "n_train",
            "n_test",
            "n_groups_train",
            "n_groups_test",
            "macro_f1",
            "balanced_accuracy",
            "accuracy",
            "macro_precision",
            "macro_recall",
        ],
    )
    classification.to_csv(os.path.join(out_dir, "results_classification.csv"), index=False)

    # ---- results_per_crop.csv
    per_crop = pd.DataFrame(per_crop_rows)
    per_crop.to_csv(os.path.join(out_dir, "results_per_crop.csv"), index=False)

    # ---- predictions_<model>_<featureset>_<classset>.csv
    predictions = pd.concat(prediction_frames, ignore_index=True)
    prediction_files = []
    for model_name in models:
        for featureset_name in FEATURESETS:
            subset = predictions[
                (predictions["model"] == model_name) & (predictions["featureset"] == featureset_name)
            ]
            if subset.empty:
                continue
            path = os.path.join(
                out_dir, "predictions_%s_%s_%s.csv" % (model_name, featureset_name, classset)
            )
            subset.drop(columns=["model", "featureset"]).to_csv(path, index=False)
            prediction_files.append(os.path.basename(path))

    # ---- confusion_<model>_<featureset>.csv + .png
    confusion_files = []
    for (model_name, featureset_name), (matrix, labels) in confusion_totals.items():
        frame = pd.DataFrame(matrix, index=labels, columns=labels)
        frame.index.name = "true\\predicted"
        csv_path = os.path.join(out_dir, "confusion_%s_%s.csv" % (model_name, featureset_name))
        frame.to_csv(csv_path)
        png_path = os.path.join(out_dir, "confusion_%s_%s.png" % (model_name, featureset_name))
        plot_confusion(
            matrix,
            labels,
            "%s / %s / %s - confusion over %d folds"
            % (model_name, featureset_name, classset, N_SPLITS),
            png_path,
        )
        confusion_files.extend([os.path.basename(csv_path), os.path.basename(png_path)])

    # ---- importance_<model>.csv
    importance_files = []
    for model_name, frames in importances.items():
        frame = pd.concat(frames, ignore_index=True)
        frame = frame[["featureset", "feature", "importance", "importance_std", "method"]]
        path = os.path.join(out_dir, "importance_%s.csv" % model_name)
        frame.to_csv(path, index=False)
        importance_files.append(os.path.basename(path))

    # ---- confidence_reliability.csv (per fold, then pooled over the five folds)
    for (model_name, featureset_name), pairs in pooled_confidence.items():
        confidences = np.concatenate([pair[0] for pair in pairs])
        correct_flags = np.concatenate([pair[1] for pair in pairs])
        reliability_rows.extend(
            confidence_table(
                confidences, correct_flags, model_name, featureset_name, classset, "all"
            )
        )

    reliability = pd.DataFrame(reliability_rows)
    reliability.to_csv(os.path.join(out_dir, "confidence_reliability.csv"), index=False)

    # ---- run_config.json
    elapsed = time.time() - started
    fold_sizes = [
        {
            "fold": fold_number,
            "n_train": int(len(train_idx)),
            "n_test": int(len(test_idx)),
            "n_groups_train": int(groups.iloc[train_idx].nunique()),
            "n_groups_test": int(groups.iloc[test_idx].nunique()),
            "group_overlap": int(
                len(set(groups.iloc[train_idx]) & set(groups.iloc[test_idx]))
            ),
            "test_class_counts": {
                str(key): int(value)
                for key, value in y.iloc[test_idx].value_counts().sort_index().items()
            },
        }
        for fold_number, (train_idx, test_idx) in enumerate(folds, start=1)
    ]

    fields_meta = {
        "path": fields_path,
        "sha256": sha256_of(fields_path),
        "rows": int(len(fields)),
        "columns": list(fields.columns),
        "location_ids_match_features": bool(
            set(fields[GROUP_COLUMN]) == set(features[GROUP_COLUMN])
        ),
        "areas": sorted(fields["area"].astype(str).unique().tolist()) if "area" in fields else [],
        "blocks": sorted(fields["block"].astype(str).unique().tolist()) if "block" in fields else [],
        "seasons": sorted(fields["season"].astype(str).unique().tolist()) if "season" in fields else [],
        "crops": sorted(fields[TARGET].astype(str).unique().tolist()) if TARGET in fields else [],
        "lat_range": [float(fields["lat"].min()), float(fields["lat"].max())] if "lat" in fields else None,
        "lon_range": [float(fields["lon"].min()), float(fields["lon"].max())] if "lon" in fields else None,
        "rows_cols_present": bool({"row", "col"} <= set(fields.columns)),
        "field_crop_matches_features": bool(
            fields.set_index(GROUP_COLUMN)[TARGET].reindex(features[GROUP_COLUMN]).reset_index(drop=True)
            .eq(features[TARGET].reset_index(drop=True))
            .all()
        )
        if TARGET in fields
        else None,
    }

    config = {
        "created_at_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "command": " ".join([os.path.basename(sys.executable)] + sys.argv),
        "argv": sys.argv,
        "task": "Task 5 - Stage 1 crop classification",
        "run": {
            "classset": classset,
            "classes": classes,
            "dropped_classes": drop,
            "n_rows": int(len(data)),
            "n_features_base9": len(BASE9_FEATURES),
            "n_features_rich": len(RICH_FEATURES),
            "target": TARGET,
            "group_column": GROUP_COLUMN,
            "trained_on": "features_2024 only (2023 is not used; the spec forbids mixing years)",
        },
        "inputs": {
            "features": {
                "path": features_path,
                "sha256": sha256_of(features_path),
                "bytes": int(os.path.getsize(features_path)),
                "rows": int(len(features)),
                "columns": int(features.shape[1]),
            },
            "fields_2024": fields_meta,
            "class_balance": {
                "path": balance_path,
                "sha256": sha256_of(balance_path),
                "rows": int(len(class_balance)),
                "support_by_crop": {str(key): int(value) for key, value in support_by_crop.items()},
                "share_by_crop": {str(key): float(value) for key, value in class_share.items()},
                "even_share": float(even_share),
            },
        },
        "features": {"BASE9": BASE9_FEATURES, "RICH": RICH_FEATURES, "excluded": EXCLUDED_COLUMNS},
        "models": {
            name: {
                "class": type(model).__name__,
                "params": {
                    key: value
                    for key, value in model.get_params().items()
                    if not callable(value)
                },
            }
            for name, model in models.items()
        },
        "preprocessing": {
            "pipeline": ["SimpleImputer(strategy='median')", "classifier"],
            "fit_on": "training fold only",
            "missing_values_in_features": {
                column: int(count)
                for column, count in features[RICH_FEATURES].isna().sum().items()
                if count
            },
        },
        "cross_validation": {
            "splitter": "StratifiedGroupKFold",
            "n_splits": N_SPLITS,
            "shuffle": True,
            "random_state": SEED,
            "group_column": GROUP_COLUMN,
            "note": (
                "The same folds are used for BASE9 and RICH. location_id is unique per "
                "row in this table, so the split behaves as a stratified 5-fold; the "
                "group columns are reported per fold so the grouping can be checked."
            ),
            "folds": fold_sizes,
        },
        "evaluation": {
            "metrics": [
                "macro_f1",
                "balanced_accuracy",
                "accuracy",
                "macro_precision",
                "macro_recall",
            ],
            "per_crop_metrics": ["precision", "recall", "f1", "support"],
            "low_support_rule": (
                "low_support_flag is true when the crop's class_balance share is below "
                "1/n_classes or the fold leaves fewer than %d test rows for it"
                % LOW_SUPPORT_MIN_TEST_ROWS
            ),
            "low_support_min_test_rows": LOW_SUPPORT_MIN_TEST_ROWS,
            "confidence_bins": N_CONFIDENCE_BINS,
            "importance_methods": {
                "RandomForest": "impurity feature_importances_, mean over folds",
                "ExtraTrees": "impurity feature_importances_, mean over folds",
                "HistGradientBoosting": "permutation_importance on the test fold, scoring f1_macro, %d repeats"
                % PERMUTATION_REPEATS,
            },
        },
        "seeds": {
            "global": SEED,
            "models": {name: SEED for name in models},
            "cross_validation": SEED,
            "permutation_importance": SEED,
        },
        "library_versions": library_versions(),
        "outputs": {
            "directory": out_dir,
            "results_classification.csv": {
                "rows": int(len(classification)),
                "columns": list(classification.columns),
            },
            "results_per_crop.csv": {"rows": int(len(per_crop)), "columns": list(per_crop.columns)},
            "predictions": prediction_files,
            "confusion": confusion_files,
            "importance": importance_files,
            "confidence_reliability.csv": {"rows": int(len(reliability))},
        },
        "runtime_seconds": round(elapsed, 2),
    }
    with open(os.path.join(out_dir, "run_config.json"), "w") as handle:
        json.dump(config, handle, indent=2, sort_keys=False)

    headline = (
        classification.groupby(["featureset", "model"])[
            ["macro_f1", "balanced_accuracy", "accuracy"]
        ]
        .agg(["mean", "std"])
        .round(4)
    )
    print("")
    print("=" * 78)
    print("Headline - %s (mean +/- sd over %d folds)" % (classset, N_SPLITS))
    print("=" * 78)
    for featureset_name in FEATURESETS:
        print("")
        print(featureset_name)
        for model_name in models:
            row = classification[
                (classification["featureset"] == featureset_name)
                & (classification["model"] == model_name)
            ]
            print(
                "  %-20s macro F1 %.4f +/- %.4f   balanced acc %.4f +/- %.4f   acc %.4f"
                % (
                    model_name,
                    row["macro_f1"].mean(),
                    row["macro_f1"].std(ddof=0),
                    row["balanced_accuracy"].mean(),
                    row["balanced_accuracy"].std(ddof=0),
                    row["accuracy"].mean(),
                )
            )
    print("")
    print("outputs in: %s" % out_dir)
    print("elapsed: %.1fs" % elapsed)


# --------------------------------------------------------------------------- #
# Diagnostics
# --------------------------------------------------------------------------- #

def run_diagnostics(args):
    results_dir = os.path.abspath(args.results) if args.results else None
    if not results_dir or not os.path.exists(results_dir):
        sys.exit("ERROR: --results must point at a finished run folder")
    classification_path = os.path.join(results_dir, "results_classification.csv")
    if not os.path.exists(classification_path):
        sys.exit("ERROR: %s not found" % classification_path)

    out_dir = os.path.abspath(args.out) if args.out else os.path.join(results_dir, "details")
    os.makedirs(out_dir, exist_ok=True)

    classification = pd.read_csv(classification_path)
    required = [
        "model",
        "featureset",
        "classset",
        "fold",
        "n_train",
        "n_test",
        "macro_f1",
        "balanced_accuracy",
        "accuracy",
        "macro_precision",
        "macro_recall",
    ]
    missing = [column for column in required if column not in classification.columns]
    if missing:
        sys.exit("ERROR: results_classification.csv is missing columns: %s" % ", ".join(missing))

    metrics = ["macro_f1", "balanced_accuracy", "accuracy", "macro_precision", "macro_recall"]
    keys = ["classset", "featureset", "model"]

    summary = (
        classification.groupby(keys)[metrics]
        .agg(["mean", "std", "min", "max", "count"])
        .round(6)
    )
    summary.columns = ["%s_%s" % (metric, stat) for metric, stat in summary.columns]
    summary = summary.reset_index()
    summary.to_csv(os.path.join(out_dir, "summary_classification.csv"), index=False)

    # Fold coverage check: every model/featureset/classset should have the same fold count.
    fold_counts = classification.groupby(keys)["fold"].nunique().reset_index(name="n_folds")
    incomplete = fold_counts[fold_counts["n_folds"] != fold_counts["n_folds"].max()]

    # Paired comparison, RICH against BASE9 on the same fold.
    paired_rows = []
    for (classset, model), group in classification.groupby(["classset", "model"]):
        for metric in metrics:
            pivot = group.pivot(index="fold", columns="featureset", values=metric)
            if "RICH" not in pivot.columns or "BASE9" not in pivot.columns:
                continue
            delta = pivot["RICH"] - pivot["BASE9"]
            paired_rows.append(
                {
                    "classset": classset,
                    "model": model,
                    "metric": metric,
                    "n_folds": int(delta.notna().sum()),
                    "base9_mean": float(pivot["BASE9"].mean()),
                    "rich_mean": float(pivot["RICH"].mean()),
                    "mean_delta": float(delta.mean()),
                    "min_delta": float(delta.min()),
                    "max_delta": float(delta.max()),
                    "folds_rich_better": int((delta > 0).sum()),
                    "folds_base9_better": int((delta < 0).sum()),
                }
            )
    paired = pd.DataFrame(paired_rows)
    paired.to_csv(os.path.join(out_dir, "paired_comparison.csv"), index=False)

    # Headline table: mean macro F1 and balanced accuracy per classset/model/featureset.
    headline_rows = []
    for _, row in summary.iterrows():
        headline_rows.append(
            {
                "classset": row["classset"],
                "model": row["model"],
                "featureset": row["featureset"],
                "macro_f1": row["macro_f1_mean"],
                "macro_f1_sd": row["macro_f1_std"],
                "balanced_accuracy": row["balanced_accuracy_mean"],
                "balanced_accuracy_sd": row["balanced_accuracy_std"],
                "accuracy": row["accuracy_mean"],
                "macro_precision": row["macro_precision_mean"],
                "macro_recall": row["macro_recall_mean"],
            }
        )
    headline = pd.DataFrame(headline_rows).sort_values(
        ["classset", "model", "featureset"]
    ).reset_index(drop=True)
    headline.to_csv(os.path.join(out_dir, "headline_table.csv"), index=False)

    lines = ["# Task 5 - classification diagnostics", ""]
    lines.append("Source: `%s` (%d rows)." % (classification_path, len(classification)))
    lines.append("")
    for classset in sorted(headline["classset"].unique()):
        lines.append("## %s" % classset)
        lines.append("")
        lines.append("| model | featureset | macro F1 | balanced accuracy | accuracy | macro precision | macro recall |")
        lines.append("| --- | --- | --- | --- | --- | --- | --- |")
        subset = headline[headline["classset"] == classset]
        for model in sorted(subset["model"].unique()):
            for featureset in ["BASE9", "RICH"]:
                row = subset[(subset["model"] == model) & (subset["featureset"] == featureset)]
                if row.empty:
                    continue
                row = row.iloc[0]
                lines.append(
                    "| %s | %s | %.4f +/- %.4f | %.4f +/- %.4f | %.4f | %.4f | %.4f |"
                    % (
                        model,
                        featureset,
                        row["macro_f1"],
                        row["macro_f1_sd"],
                        row["balanced_accuracy"],
                        row["balanced_accuracy_sd"],
                        row["accuracy"],
                        row["macro_precision"],
                        row["macro_recall"],
                    )
                )
        lines.append("")
    with open(os.path.join(out_dir, "headline_table.md"), "w") as handle:
        handle.write("\n".join(lines) + "\n")

    # Per-crop summary, if the run wrote one.
    per_crop_path = os.path.join(results_dir, "results_per_crop.csv")
    per_crop_lines = []
    if os.path.exists(per_crop_path):
        per_crop = pd.read_csv(per_crop_path)
        crop_summary = (
            per_crop.groupby(["classset", "featureset", "model", "crop"])
            .agg(
                precision=("precision", "mean"),
                recall=("recall", "mean"),
                f1=("f1", "mean"),
                support=("support", "mean"),
                low_support_flag=("low_support_flag", "max"),
            )
            .round(4)
            .reset_index()
        )
        crop_summary.to_csv(os.path.join(out_dir, "per_crop_summary.csv"), index=False)
        weakest = crop_summary.sort_values("f1").groupby(["classset", "featureset", "model"]).head(1)
        for _, row in weakest.iterrows():
            per_crop_lines.append(
                "- %s / %s / %s: weakest crop is %s (F1 %.4f, support %.1f, low support: %s)"
                % (
                    row["classset"],
                    row["featureset"],
                    row["model"],
                    row["crop"],
                    row["f1"],
                    row["support"],
                    "yes" if row["low_support_flag"] else "no",
                )
            )

    # Chart of macro F1 by model and feature set.
    try:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        classes = sorted(headline["classset"].unique())
        figure, axes = plt.subplots(1, len(classes), figsize=(5.2 * len(classes), 4.4), squeeze=False)
        for position, classset in enumerate(classes):
            axis = axes[0][position]
            subset = headline[headline["classset"] == classset]
            models_list = sorted(subset["model"].unique())
            positions = np.arange(len(models_list))
            width = 0.38
            for offset, featureset in [(-width / 2, "BASE9"), (width / 2, "RICH")]:
                values = []
                errors = []
                for model in models_list:
                    row = subset[(subset["model"] == model) & (subset["featureset"] == featureset)]
                    values.append(float(row["macro_f1"].iloc[0]) if not row.empty else np.nan)
                    errors.append(float(row["macro_f1_sd"].iloc[0]) if not row.empty else np.nan)
                axis.bar(positions + offset, values, width, yerr=errors, capsize=3, label=featureset)
            axis.set_xticks(positions)
            axis.set_xticklabels(models_list, rotation=20, ha="right")
            axis.set_ylim(0.6, 1.0)
            axis.set_ylabel("macro F1")
            axis.set_title(classset)
            axis.grid(axis="y", alpha=0.3)
            axis.legend()
        figure.tight_layout()
        figure.savefig(os.path.join(out_dir, "headline_macro_f1.png"), dpi=150)
        plt.close(figure)
    except Exception as error:  # pragma: no cover
        print("chart skipped: %s" % error)

    # Narrative.
    lines = ["# Task 5 - diagnostics", ""]
    lines.append("Run folder: `%s`" % results_dir)
    lines.append("")
    lines.append("## Fold coverage")
    lines.append("")
    lines.append(
        "%d rows across %d model/feature-set/class-set combinations."
        % (len(classification), len(fold_counts))
    )
    if len(incomplete):
        lines.append("")
        lines.append("WARNING: these combinations do not have the full fold count:")
        for _, row in incomplete.iterrows():
            lines.append(
                "- %s / %s / %s: %d folds"
                % (row["classset"], row["featureset"], row["model"], row["n_folds"])
            )
    else:
        lines.append("Every combination has the same number of folds.")
    lines.append("")
    lines.append("## Headline")
    lines.append("")
    lines.extend(headline_table_lines(headline))
    lines.append("")
    if not paired.empty:
        lines.append("## RICH against BASE9, paired by fold (macro F1)")
        lines.append("")
        lines.append("| classset | model | BASE9 | RICH | mean delta | folds RICH better |")
        lines.append("| --- | --- | --- | --- | --- | --- |")
        subset = paired[paired["metric"] == "macro_f1"]
        for _, row in subset.iterrows():
            lines.append(
                "| %s | %s | %.4f | %.4f | %+.4f | %d/%d |"
                % (
                    row["classset"],
                    row["model"],
                    row["base9_mean"],
                    row["rich_mean"],
                    row["mean_delta"],
                    row["folds_rich_better"],
                    row["n_folds"],
                )
            )
        lines.append("")
    if per_crop_lines:
        lines.append("## Weakest crop per setup")
        lines.append("")
        lines.extend(per_crop_lines)
        lines.append("")
    with open(os.path.join(out_dir, "diagnostics.md"), "w") as handle:
        handle.write("\n".join(lines) + "\n")

    print("diagnostics written to %s" % out_dir)
    for name in sorted(os.listdir(out_dir)):
        print("  %s" % name)
    print("")
    print("\n".join(headline_table_lines(headline)))


def headline_table_lines(headline):
    lines = [
        "| classset | model | featureset | macro F1 | balanced accuracy | accuracy |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for _, row in headline.iterrows():
        lines.append(
            "| %s | %s | %s | %.4f | %.4f | %.4f |"
            % (
                row["classset"],
                row["model"],
                row["featureset"],
                row["macro_f1"],
                row["balanced_accuracy"],
                row["accuracy"],
            )
        )
    return lines


# --------------------------------------------------------------------------- #
# CLI
# --------------------------------------------------------------------------- #

def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Task 5 - train and evaluate the crop classifiers."
    )
    parser.add_argument("--features", help="features_2024.csv (the only table trained on)")
    parser.add_argument("--fields", help="fields_2024.csv (field metadata for run_config.json)")
    parser.add_argument("--class-balance", help="class_balance.csv (support per crop)")
    parser.add_argument("--out", default="results/", help="output folder")
    parser.add_argument("--classes", type=int, default=7, help="number of classes in this run")
    parser.add_argument(
        "--drop",
        nargs="+",
        default=None,
        help="class(es) to drop, for example: --drop sugarbeet",
    )
    parser.add_argument(
        "--diagnostics",
        action="store_true",
        help="read a finished run and write the comparison tables",
    )
    parser.add_argument("--results", help="run folder to read in diagnostics mode")
    args = parser.parse_args(argv)

    if args.diagnostics:
        if not args.results:
            parser.error("--diagnostics needs --results <run folder>")
    elif not args.features:
        parser.error("--features is required")
    return args


def main(argv=None):
    args = parse_args(argv)
    if args.diagnostics:
        run_diagnostics(args)
    else:
        run(args)
    return 0


if __name__ == "__main__":
    sys.exit(main())
