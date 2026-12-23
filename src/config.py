"""Centralized filesystem paths for the 'When Will the Field Get Thirsty?' pipeline."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# Data directories
DATA_DIR = ROOT / "data"
RAW_DATA_DIR = DATA_DIR / "raw"
INTERIM_DATA_DIR = DATA_DIR / "interim"
PROCESSED_DATA_DIR = DATA_DIR / "processed"
FORECAST_DATA_DIR = PROCESSED_DATA_DIR / "forecast"

# Trained models
MODELS_DIR = ROOT / "models"

# Outputs
OUTPUTS_DIR = ROOT / "outputs"
FIGURES_DIR = OUTPUTS_DIR / "figures"
TABLES_DIR = OUTPUTS_DIR / "tables"

# Documentation & reports
DOCS_DIR = ROOT / "docs"
REPORTS_DIR = DOCS_DIR / "reports"
DELIVERABLES_DIR = DOCS_DIR / "deliverables"
