# MedGrid Prediction Engine (`ml/`)

Reproducible machine-learning pipeline for estimating treatment cost (USD) and quote turnaround time (hours) from synthetic historical cases (`seed=42`).

## Environment setup

Pinned dependencies are listed in `ml/requirements.txt` (Python 3.11+):

```bash
python -m venv ml/.venv
# Windows:
ml\.venv\Scripts\activate
# macOS / Linux:
# source ml/.venv/bin/activate
pip install -r ml/requirements.txt
```

## Reproducing dataset, training, evaluation, and artifacts

Run from the `medgrid-care/` repository root:

```bash
python ml/generate_dataset.py
python ml/train.py
```

Outputs generated:
- `ml/data/medgrid_cases.csv` — 5,000 synthetic cases (`seed=42`, ~2% missing values, 30 outliers)
- `ml/data/DATA_CARD.md` — full feature schema, assumed price ranges, and synthetic-data disclaimer
- `ml/artifacts/model.joblib` — trained scikit-learn pipelines and conformal quantiles
- `ml/artifacts/ridge_model.json` — exported Ridge weights, scalers, vocabularies, and conformal quantile consumed directly by Node.js (`server/src/prediction/predict.ts`) with zero Python runtime dependency
- `ml/artifacts/test_sample_50.json` — 50 held-out test rows + Python predictions for TypeScript parity testing
- `ml/artifacts/metrics.json` & `ml/artifacts/model_card.md`
- `docs/prediction_engine/results_table.md` & 9 publication-ready PNG figures (300 dpi)

## Running tests

Python ML tests:
```bash
pytest ml/tests
```

Full Node/TypeScript API & parity tests (including T1–T15):
```bash
npm test
```
