"""Automated unit and integrity tests for the 'When Will the Field Get Thirsty?' pipeline.
Run via:
  py -3.14 -m unittest discover -s tests -v
or:
  pytest tests/ -v
"""
import json
import sys
import unittest
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import GroupKFold

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from src.config import (
    FORECAST_DATA_DIR,
    MODELS_DIR,
    PROCESSED_DATA_DIR,
    TABLES_DIR,
)
from src.forecasting.alerting_engine import (
    CONFIDENCE_CUT,
    estimate_advisory_minutes,
    generate_field_alert,
    is_causal_harvest_stage,
)
from src.predict import predict_field, rank_fields


class TestPipelineIntegrity(unittest.TestCase):
    def test_canonical_artifacts_exist(self):
        for p in [
            PROCESSED_DATA_DIR / "features_2024.csv",
            PROCESSED_DATA_DIR / "merged_series_2024.csv",
            FORECAST_DATA_DIR / "stress_pairs.csv",
            FORECAST_DATA_DIR / "stress_pairs_2023.csv",
            MODELS_DIR / "crop_model.joblib",
            MODELS_DIR / "forecast_model.joblib",
            MODELS_DIR / "conformal_quantiles.json",
            TABLES_DIR / "classification" / "confidence_reliability.csv",
        ]:
            self.assertTrue(p.exists(), f"Missing expected artifact: {p}")

    def test_grouped_split_zero_field_leakage(self):
        pairs = pd.read_csv(FORECAST_DATA_DIR / "stress_pairs.csv", usecols=["location_id", "d_ndmi"])
        gkf = GroupKFold(5)
        for tr, te in gkf.split(pairs, groups=pairs["location_id"]):
            overlap = set(pairs["location_id"].iloc[tr]) & set(pairs["location_id"].iloc[te])
            self.assertEqual(len(overlap), 0, "Field leakage detected between train and test folds!")

    def test_alerting_boundaries_and_guards(self):
        # Exact boundary rules
        self.assertEqual(generate_field_alert("wheat", 0.90, -0.05, 0.30)["level"], 1)
        self.assertEqual(generate_field_alert("wheat", 0.90, -0.051, 0.30)["level"], 2)
        self.assertEqual(generate_field_alert("wheat", 0.90, -0.10, 0.30)["level"], 2)
        self.assertEqual(generate_field_alert("wheat", 0.90, -0.101, 0.30)["level"], 3)
        # Hybrid event classifier trigger
        self.assertEqual(generate_field_alert("wheat", 0.90, -0.07, 0.30, p_stress=0.50)["level"], 3)
        # Causal harvest guard downgrades Urgent -> Monitor
        self.assertEqual(generate_field_alert("wheat", 0.90, -0.15, 0.20, p_stress=0.80, causal_harvest_guard=True)["level"], 2)
        # Low-confidence flag annotates without changing level
        low = generate_field_alert("wheat", CONFIDENCE_CUT - 0.1, -0.15, 0.20)
        self.assertTrue(low["low_confidence"])
        self.assertEqual(low["level"], 3)
        # Causal harvest rule checks
        self.assertTrue(is_causal_harvest_stage(0.70, 0.50, -0.18, 30))
        self.assertFalse(is_causal_harvest_stage(0.70, 0.85, -0.05, 10))
        self.assertFalse(is_causal_harvest_stage(None, 0.50, -0.18, 30))

    def test_advisory_calculator_monotonicity(self):
        r_flood = estimate_advisory_minutes(4200, "wheat", 5.0, 0.0, 4, "flood")
        r_drip = estimate_advisory_minutes(4200, "wheat", 5.0, 0.0, 4, "drip")
        self.assertGreater(r_flood["minutes_high"], r_flood["minutes_low"])
        # Flood (0.55 eff) requires more pump time than Drip (0.90 eff)
        self.assertGreater(r_flood["minutes_low"], r_drip["minutes_low"])

    def test_conformal_coverage_guarantee(self):
        cov = pd.read_csv(TABLES_DIR / "forecasting" / "conformal_coverage.csv")
        row90 = cov[cov["nominal_coverage"] == 0.90].iloc[0]
        self.assertGreaterEqual(row90["empirical_oof_coverage"], 0.88)
        self.assertLessEqual(row90["empirical_oof_coverage"], 0.93)

    def test_end_to_end_predict_field_and_rank(self):
        pairs = pd.read_csv(FORECAST_DATA_DIR / "stress_pairs.csv", usecols=["location_id"], nrows=5)
        fid = int(pairs["location_id"].iloc[0])
        res = predict_field(fid)
        self.assertEqual(res["field_id"], fid)
        self.assertIn(res["alert"]["level"], (1, 2, 3))
        self.assertEqual(len(res["conformal_90_interval"]), 2)
        self.assertLess(res["conformal_90_interval"][0], res["conformal_90_interval"][1])
        self.assertGreaterEqual(len(res["days_to_thirst"]["curve"]), 5)
        self.assertEqual(len(res["top_treeshap_drivers"]), 5)

        top5, full = rank_fields(region="MLL", top_n=5)
        self.assertEqual(len(top5), 5)
        self.assertGreater(len(full), 100)


if __name__ == "__main__":
    unittest.main()
