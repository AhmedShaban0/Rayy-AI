# Preprocessing Decisions Log

| Step | What was done | Rows/Cells affected | Reason | Where it lives |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Merged extraction shards | 6 shards per index | Combine extracted data | `src/eda_preprocessing_docs.py` |
| 2 | Deduplicated observations | 67633 rows kept | Keep lowest cloud cover | `src/eda_preprocessing_docs.py` |
| 3 | Dropped all-empty passes | 0 rows | No valid data | `src/eda_preprocessing_docs.py` |
| 4 | Flagged thin field-seasons | 0 fields | < 8 valid dates | `src/eda_preprocessing_docs.py` |
| 5 | Flagged internal gaps (>30 days) | 162 fields | Large missing window | `src/eda_preprocessing_docs.py` |
| 6 | Imputed missing features | 526 cells | Median imputation | `src/eda_preprocessing_docs.py` |
