"""Unit tests for Rayy AI advanced ML & agronomic analytics."""
import sys
import unittest
from pathlib import Path

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

from src.config import FORECAST_DATA_DIR, PROCESSED_DATA_DIR
from src.forecasting.advanced_analytics import (
    build_alert_dispatch,
    compute_irrigation_comparison,
    compute_peer_benchmark,
    detect_irrigation_events,
    simulate_what_if,
    translate_shap_drivers,
)
from src.predict import load_artifacts


class TestAdvancedAnalytics(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pairs = pd.read_csv(FORECAST_DATA_DIR / "stress_pairs.csv", parse_dates=["date_t", "date_t1"])
        cls.fields = pd.read_csv(PROCESSED_DATA_DIR / "fields_2024.csv")
        cls.crop_bundle, cls.fc_bundle, cls.conformal = load_artifacts()

    def test_detect_irrigation_events(self):
        fid = int(self.pairs["location_id"].iloc[0])
        sub = self.pairs[self.pairs["location_id"] == fid]
        res = detect_irrigation_events(sub)
        self.assertIn("total_detected", res)
        self.assertIsInstance(res["events"], list)

    def test_irrigation_comparison_drip_saves_water(self):
        comp = compute_irrigation_comparison(4200.0, "wheat", 5.5, 0.0, pump_inch=4, current_method="flood")
        self.assertAlmostEqual(comp["area_feddan"], 1.0, places=2)
        self.assertGreater(comp["upgrade_to_drip_savings"]["water_saved_pct"], 30.0)
        self.assertGreater(comp["upgrade_to_drip_savings"]["season_fuel_saved_egp"], 0)

    def test_peer_benchmark(self):
        latest = self.pairs.sort_values("date_t").groupby("location_id", as_index=False).last()
        latest["pred_crop"] = latest["crop"]
        row = latest.iloc[0]
        bench = compute_peer_benchmark(
            int(row["location_id"]), str(row["area"]), str(row["crop"]),
            float(row["ndmi_t"]), float(row["d_ndmi"]), latest,
        )
        self.assertGreater(bench["peer_count"], 0)
        self.assertGreaterEqual(bench["ndmi_percentile"], 0.0)
        self.assertLessEqual(bench["ndmi_percentile"], 100.0)
        self.assertTrue(len(bench["summary_ar"]) > 5)

    def test_translate_shap_drivers(self):
        raw = [
            {"feature": "past_et0", "value": 68.5, "shap_impact": -0.042},
            {"feature": "ndmi_lag0", "value": 0.25, "shap_impact": 0.018},
        ]
        tr = translate_shap_drivers(raw)
        self.assertEqual(tr[0]["direction"], "drying")
        self.assertEqual(tr[1]["direction"], "moistening")
        self.assertIn("البخر", tr[0]["label_ar"])

    def test_what_if_simulation(self):
        row = self.pairs.iloc[0]
        sim = simulate_what_if(
            self.fc_bundle, row, str(row["crop"]), 0.95,
            temp_delta_c=4.0, precip_delta_mm=0.0, et0_multiplier=1.2, extra_gap_days=5,
        )
        self.assertIn("simulated", sim)
        self.assertIn("days_to_thirst", sim["simulated"])

    def test_whatsapp_dispatch(self):
        disp = build_alert_dispatch(287, "ZAN", "wheat", "urgent", 5, 85.0, phone="+201001234567")
        self.assertIn("wa.me/201001234567", disp["whatsapp_url"])
        self.assertIn("Rayy AI", disp["message_ar"])


if __name__ == "__main__":
    unittest.main()
