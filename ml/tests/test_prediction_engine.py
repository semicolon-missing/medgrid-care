"""Automated ML verification tests for MedGrid Prediction Engine."""

from __future__ import annotations

import json
import pathlib
import sys

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge

ML_DIR = pathlib.Path(__file__).resolve().parents[1]
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

from data.generate_dataset import FORBIDDEN_COLUMNS, generate_cases  # noqa: E402
from ridge_scratch import RidgeClosedForm, RidgeGradientDescent  # noqa: E402
from train import (  # noqa: E402
    COST_FEATURES,
    FORBIDDEN_FEATURES,
    TURNAROUND_FEATURES,
    assert_no_forbidden_features,
    quote_to_bill_variance,
)


def test_no_forbidden_features_in_dataset_or_model():
    df = pd.read_csv(ML_DIR / "data" / "medgrid_cases.csv")
    forbidden_all = FORBIDDEN_COLUMNS | FORBIDDEN_FEATURES
    assert forbidden_all.isdisjoint({c.lower() for c in df.columns})
    assert_no_forbidden_features(COST_FEATURES, extra_forbidden={"patient_language"})
    assert_no_forbidden_features(TURNAROUND_FEATURES)

    art = json.loads((ML_DIR / "artifacts" / "ridge_model.json").read_text(encoding="utf-8"))
    for sub_key in ("cost", "turnaround"):
        feats = [f.lower() for f in art[sub_key]["feature_names"]]
        for f in feats:
            for bad in forbidden_all:
                assert f != bad and not f.startswith(f"{bad}="), f"Forbidden feature leaked: {f}"
    # patient_language must not be in cost features
    assert not any(f.startswith("patient_language=") for f in art["cost"]["feature_names"])


def test_dataset_generator_is_deterministic():
    df1 = generate_cases(n_rows=200, seed=42)
    df2 = generate_cases(n_rows=200, seed=42)
    pd.testing.assert_frame_equal(df1, df2)


def test_ridge_scratch_matches_sklearn_within_1e6():
    rng = np.random.default_rng(42)
    X = rng.normal(size=(120, 10))
    true_w = rng.normal(size=10)
    y = X @ true_w + 3.5 + rng.normal(scale=0.1, size=120)

    lam = 0.01
    m = X.shape[0]
    sk = Ridge(alpha=2.0 * m * lam).fit(X, y)
    cf = RidgeClosedForm(lam=lam).fit(X, y)
    gd = RidgeGradientDescent(lam=lam, lr=0.1, n_iters=10000, tol=1e-14).fit(X, y)

    assert np.max(np.abs(cf.coef_ - sk.coef_)) < 1e-6
    assert abs(cf.intercept_ - float(sk.intercept_)) < 1e-6
    assert np.max(np.abs(gd.coef_ - sk.coef_)) < 1e-6
    assert abs(gd.intercept_ - float(sk.intercept_)) < 1e-6


def test_artifacts_metrics_and_conformal_coverage():
    metrics = json.loads((ML_DIR / "artifacts" / "metrics.json").read_text(encoding="utf-8"))
    cov = metrics["cost"]["conformal"]["empirical_coverage"]
    assert 0.72 <= cov <= 0.88, f"Unexpected conformal coverage: {cov}"
    assert metrics["cost"]["scratch_verification"]["closed_form_max_coef_diff"] < 1e-6
    assert metrics["cost"]["scratch_verification"]["gd_max_coef_diff"] < 1e-6

    bundle = joblib.load(ML_DIR / "artifacts" / "model.joblib")
    sample_50 = json.loads((ML_DIR / "artifacts" / "test_sample_50.json").read_text(encoding="utf-8"))
    assert len(sample_50) == 50
    df_50 = pd.DataFrame([r["inputs"] for r in sample_50])
    df_50 = df_50.where(df_50.notna(), np.nan)
    pred_usd = np.exp(bundle["cost_ridge"].predict(df_50[COST_FEATURES]))
    for i, row in enumerate(sample_50):
        p = row["python_prediction"]
        assert abs(pred_usd[i] - p["estimate_usd"]) < 1e-6
        assert p["band_low_usd"] <= p["estimate_usd"] <= p["band_high_usd"]


def test_quote_to_bill_variance_eq31():
    v = quote_to_bill_variance(np.array([5000.0, 5000.0]), np.array([5250.0, 5000.0]))
    assert np.allclose(v, [5.0, 0.0])
