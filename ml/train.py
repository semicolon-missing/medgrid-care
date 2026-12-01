"""Training, evaluation, conformal calibration, and artifact export for MedGrid Prediction Engine.

Reproducible pipeline (seed=42):
  1. Load ml/data/medgrid_cases.csv and enforce forbidden-feature checks.
  2. Stratified 70/15/15 split by treatment (train / validation-calibration / held-out test).
  3. Fit 6 models for both cost_usd (trained on log(cost)) and quote_turnaround_hours:
     - Baseline (per-treatment mean)
     - OLS LinearRegression
     - Ridge Regression (Equation 2.2) tuned via 5-fold CV over lambda
     - LassoCV
     - RandomForestRegressor
     - HistGradientBoostingRegressor
  4. Verify from-scratch NumPy Ridge (closed-form & batch GD) matches sklearn Ridge within 1e-6.
  5. Compute split conformal prediction intervals (~80% coverage) on validation set.
  6. Evaluate held-out test metrics, quote-to-bill variance V (Equation 3.1), and group fairness.
  7. Export ml/artifacts/{model.joblib, ridge_model.json, test_sample_50.json, metrics.json, model_card.md}
     and report outputs in docs/prediction_engine/.
"""

from __future__ import annotations

import json
import math
import pathlib
import sys
from typing import Any

import joblib
import matplotlib
import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LassoCV, LinearRegression, Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import KFold, learning_curve, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ML_DIR = pathlib.Path(__file__).resolve().parent
ROOT_DIR = ML_DIR.parent
if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

from ridge_scratch import RidgeClosedForm, RidgeGradientDescent  # noqa: E402

SEED = 42
MODEL_VERSION = "medgrid-ridge-v1.0.0"
CONFORMAL_ALPHA = 0.20  # Target 80% empirical coverage

DATA_PATH = ML_DIR / "data" / "medgrid_cases.csv"
ARTIFACTS_DIR = ML_DIR / "artifacts"
DOCS_DIR = ROOT_DIR / "docs" / "prediction_engine"

FORBIDDEN_FEATURES = {
    "insurance",
    "insurance_status",
    "ability_to_pay",
    "abilitytopay",
    "income",
    "nationality",
    "country",
    "payment_method",
    "paymentmethod",
    "insured",
    "payer",
}

COST_NUMERIC_FEATURES = [
    "hospital_tier",
    "planned_stay_days",
    "records_complete",
    "teleconsult_wait_days",
    "season_month",
]
COST_CATEGORICAL_FEATURES = [
    "treatment",
    "system",
    "city",
    "accreditation",
    "room_type",
    "complexity_band",
    "implant_or_consumable_grade",
]
COST_FEATURES = COST_NUMERIC_FEATURES + COST_CATEGORICAL_FEATURES

TURNAROUND_NUMERIC_FEATURES = list(COST_NUMERIC_FEATURES)
TURNAROUND_CATEGORICAL_FEATURES = COST_CATEGORICAL_FEATURES + ["patient_language"]
TURNAROUND_FEATURES = TURNAROUND_NUMERIC_FEATURES + TURNAROUND_CATEGORICAL_FEATURES


class TreatmentMeanRegressor(BaseEstimator, RegressorMixin):
    """Baseline regressor predicting the training mean per treatment."""

    def fit(self, X: pd.DataFrame, y: np.ndarray) -> "TreatmentMeanRegressor":
        y_arr = np.asarray(y, dtype=np.float64)
        self.global_mean_ = float(np.mean(y_arr))
        df_tmp = pd.DataFrame({"treatment": X["treatment"].astype(str).values, "y": y_arr})
        self.group_means_ = df_tmp.groupby("treatment")["y"].mean().to_dict()
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        return np.array(
            [self.group_means_.get(str(t), self.global_mean_) for t in X["treatment"]],
            dtype=np.float64,
        )


def assert_no_forbidden_features(columns: list[str], extra_forbidden: set[str] | None = None) -> None:
    lowered = {c.lower() for c in columns}
    forbidden = set(FORBIDDEN_FEATURES)
    if extra_forbidden:
        forbidden |= {c.lower() for c in extra_forbidden}
    hits = lowered.intersection(forbidden)
    if hits:
        raise ValueError(f"Forbidden feature(s) detected: {sorted(hits)}")


def build_preprocessor(numeric_cols: list[str], categorical_cols: list[str]) -> Pipeline:
    """Build deterministic ColumnTransformer + StandardScaler pipeline."""
    num_pipe = Pipeline([("imputer", SimpleImputer(strategy="median"))])
    cat_pipe = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    ct = ColumnTransformer(
        transformers=[
            ("num", num_pipe, numeric_cols),
            ("cat", cat_pipe, categorical_cols),
        ],
        remainder="drop",
    )
    return Pipeline([("ct", ct), ("scaler", StandardScaler())])


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict[str, float]:
    y_true = np.asarray(y_true, dtype=np.float64)
    y_pred = np.asarray(y_pred, dtype=np.float64)
    abs_pct = np.abs((y_true - y_pred) / np.clip(np.abs(y_true), 1e-9, None)) * 100.0
    return {
        "mae": round(float(mean_absolute_error(y_true, y_pred)), 4),
        "rmse": round(float(math.sqrt(mean_squared_error(y_true, y_pred))), 4),
        "r2": round(float(r2_score(y_true, y_pred)), 6),
        "mape_pct": round(float(np.mean(abs_pct)), 4),
        "medape_pct": round(float(np.median(abs_pct)), 4),
    }


def quote_to_bill_variance(q_quoted: np.ndarray, b_final: np.ndarray) -> np.ndarray:
    """Equation 3.1: V = (B_final - Q_quoted) / Q_quoted * 100%."""
    q_arr = np.asarray(q_quoted, dtype=np.float64)
    b_arr = np.asarray(b_final, dtype=np.float64)
    return ((b_arr - q_arr) / q_arr) * 100.0


def tune_ridge_lambda(
    X_train: pd.DataFrame,
    y_train: np.ndarray,
    numeric_cols: list[str],
    categorical_cols: list[str],
    is_log_target: bool,
) -> tuple[float, float, list[dict[str, float]]]:
    """Tune Ridge lambda (Eq. 2.2) with 5-fold CV on train split."""
    lambdas = np.logspace(-6, 0.5, 25)
    kf = KFold(n_splits=5, shuffle=True, random_state=SEED)
    cv_rows: list[dict[str, float]] = []

    best_lam = float(lambdas[0])
    best_cv_rmse = float("inf")

    for lam in lambdas:
        fold_rmses: list[float] = []
        fold_maes: list[float] = []
        for tr_idx, va_idx in kf.split(X_train):
            X_tr = X_train.iloc[tr_idx]
            X_va = X_train.iloc[va_idx]
            y_tr = y_train[tr_idx]
            y_va = y_train[va_idx]

            prep = build_preprocessor(numeric_cols, categorical_cols)
            X_tr_mat = prep.fit_transform(X_tr)
            X_va_mat = prep.transform(X_va)

            m_fold = X_tr_mat.shape[0]
            alpha_sk = 2.0 * m_fold * float(lam)
            model = Ridge(alpha=alpha_sk, random_state=SEED)
            model.fit(X_tr_mat, y_tr)
            pred = model.predict(X_va_mat)
            if is_log_target:
                rmse = math.sqrt(mean_squared_error(np.exp(y_va), np.exp(pred)))
                mae = mean_absolute_error(np.exp(y_va), np.exp(pred))
            else:
                rmse = math.sqrt(mean_squared_error(y_va, pred))
                mae = mean_absolute_error(y_va, pred)
            fold_rmses.append(float(rmse))
            fold_maes.append(float(mae))

        mean_rmse = float(np.mean(fold_rmses))
        mean_mae = float(np.mean(fold_maes))
        cv_rows.append({"lambda": float(lam), "cv_rmse": mean_rmse, "cv_mae": mean_mae})
        if mean_rmse < best_cv_rmse:
            best_cv_rmse = mean_rmse
            best_lam = float(lam)

    m_full = len(X_train)
    best_alpha_sk = 2.0 * m_full * best_lam
    return best_lam, best_alpha_sk, cv_rows


def train_and_evaluate_target(
    target_name: str,
    X_train: pd.DataFrame,
    y_train: np.ndarray,
    X_val: pd.DataFrame,
    y_val: np.ndarray,
    X_test: pd.DataFrame,
    y_test: np.ndarray,
    numeric_cols: list[str],
    categorical_cols: list[str],
    is_log_target: bool,
) -> dict[str, Any]:
    """Train all 6 models for one target, tune Ridge, verify scratch Ridge, evaluate on test."""
    y_train_fit = np.log(y_train) if is_log_target else y_train

    best_lam, best_alpha_sk, cv_curve = tune_ridge_lambda(
        X_train, y_train_fit, numeric_cols, categorical_cols, is_log_target
    )

    def make_pipe(estimator: Any) -> Pipeline:
        return Pipeline([("prep", build_preprocessor(numeric_cols, categorical_cols)), ("model", estimator)])

    models: dict[str, Any] = {
        "Baseline (Treatment Mean)": TreatmentMeanRegressor(),
        "Linear Regression (OLS)": make_pipe(LinearRegression()),
        "Ridge Regression (Eq. 2.2)": make_pipe(Ridge(alpha=best_alpha_sk, random_state=SEED)),
        "Lasso": make_pipe(LassoCV(cv=5, random_state=SEED, max_iter=10000)),
        "Random Forest": make_pipe(
            RandomForestRegressor(
                n_estimators=200, max_depth=16, min_samples_leaf=3, random_state=SEED, n_jobs=-1
            )
        ),
        "Gradient Boosting": make_pipe(
            HistGradientBoostingRegressor(
                max_iter=250, learning_rate=0.06, max_leaf_nodes=31, random_state=SEED
            )
        ),
    }

    val_preds: dict[str, np.ndarray] = {}
    test_preds: dict[str, np.ndarray] = {}
    test_metrics: dict[str, dict[str, float]] = {}

    for name, mdl in models.items():
        mdl.fit(X_train, y_train_fit)
        raw_val = mdl.predict(X_val)
        raw_test = mdl.predict(X_test)
        val_preds[name] = np.exp(raw_val) if is_log_target else raw_val
        test_preds[name] = np.exp(raw_test) if is_log_target else raw_test
        test_metrics[name] = compute_metrics(y_test, test_preds[name])

    # From-scratch Ridge verification against sklearn Ridge
    ridge_pipe: Pipeline = models["Ridge Regression (Eq. 2.2)"]
    X_train_proc = ridge_pipe.named_steps["prep"].transform(X_train)
    sk_ridge: Ridge = ridge_pipe.named_steps["model"]

    scratch_cf = RidgeClosedForm(lam=best_lam).fit(X_train_proc, y_train_fit)
    scratch_gd = RidgeGradientDescent(lam=best_lam, lr=0.1, n_iters=12000, tol=1e-14).fit(
        X_train_proc, y_train_fit
    )

    cf_coef_diff = float(np.max(np.abs(scratch_cf.coef_ - sk_ridge.coef_)))
    cf_int_diff = float(abs(scratch_cf.intercept_ - float(sk_ridge.intercept_)))
    gd_coef_diff = float(np.max(np.abs(scratch_gd.coef_ - sk_ridge.coef_)))
    gd_int_diff = float(abs(scratch_gd.intercept_ - float(sk_ridge.intercept_)))

    assert cf_coef_diff < 1e-6 and cf_int_diff < 1e-6, (
        f"Closed-form Ridge mismatch for {target_name}: coef={cf_coef_diff}, int={cf_int_diff}"
    )
    assert gd_coef_diff < 1e-6 and gd_int_diff < 1e-6, (
        f"Gradient-descent Ridge mismatch for {target_name}: coef={gd_coef_diff}, int={gd_int_diff}"
    )

    # Split conformal calibration on val set (target ~80% coverage)
    raw_val_ridge = ridge_pipe.predict(X_val)
    raw_test_ridge = ridge_pipe.predict(X_test)
    y_val_fit = np.log(y_val) if is_log_target else y_val
    cal_residuals = np.abs(y_val_fit - raw_val_ridge)
    n_cal = len(cal_residuals)
    q_level = min(1.0, math.ceil((n_cal + 1) * (1.0 - CONFORMAL_ALPHA)) / n_cal)
    conformal_q = float(np.quantile(cal_residuals, q_level, method="higher"))

    if is_log_target:
        band_low_test = np.exp(raw_test_ridge - conformal_q)
        band_high_test = np.exp(raw_test_ridge + conformal_q)
    else:
        band_low_test = np.maximum(0.5, raw_test_ridge - conformal_q)
        band_high_test = raw_test_ridge + conformal_q

    covered = (y_test >= band_low_test) & (y_test <= band_high_test)
    conformal_stats = {
        "target_coverage": 1.0 - CONFORMAL_ALPHA,
        "empirical_coverage": round(float(np.mean(covered)), 4),
        "conformal_q": float(conformal_q),
        "avg_band_width": round(float(np.mean(band_high_test - band_low_test)), 2),
        "median_band_width": round(float(np.median(band_high_test - band_low_test)), 2),
    }

    # Learning curve for Ridge on train+val
    X_tv = pd.concat([X_train, X_val], axis=0)
    y_tv_fit = np.concatenate([y_train_fit, y_val_fit])
    lc_sizes, lc_train_scores, lc_val_scores = learning_curve(
        make_pipe(Ridge(alpha=best_alpha_sk, random_state=SEED)),
        X_tv,
        y_tv_fit,
        cv=KFold(n_splits=5, shuffle=True, random_state=SEED),
        train_sizes=np.linspace(0.1, 1.0, 8),
        scoring="neg_root_mean_squared_error",
        n_jobs=-1,
    )

    return {
        "target": target_name,
        "is_log_target": is_log_target,
        "best_lambda": best_lam,
        "best_alpha_sklearn": best_alpha_sk,
        "cv_curve": cv_curve,
        "models": models,
        "ridge_pipe": ridge_pipe,
        "test_metrics": test_metrics,
        "test_preds": test_preds,
        "band_low_test": band_low_test,
        "band_high_test": band_high_test,
        "conformal": conformal_stats,
        "scratch_verification": {
            "closed_form_max_coef_diff": cf_coef_diff,
            "closed_form_intercept_diff": cf_int_diff,
            "gd_max_coef_diff": gd_coef_diff,
            "gd_intercept_diff": gd_int_diff,
            "gd_iterations": len(scratch_gd.cost_history_),
            "gd_initial_J": scratch_gd.cost_history_[0],
            "gd_final_J": scratch_gd.cost_history_[-1],
        },
        "gd_cost_history": scratch_gd.cost_history_,
        "learning_curve": {
            "train_sizes": lc_sizes.tolist(),
            "train_rmse": (-lc_train_scores).mean(axis=1).tolist(),
            "val_rmse": (-lc_val_scores).mean(axis=1).tolist(),
        },
    }


def export_ridge_json(cost_res: dict[str, Any], turn_res: dict[str, Any]) -> dict[str, Any]:
    """Serialize Ridge preprocessing + weights + conformal quantile for deterministic TS inference."""

    def extract_submodel(
        pipe: Pipeline,
        numeric_cols: list[str],
        categorical_cols: list[str],
        conformal_q: float,
        target_transform: str,
    ) -> dict[str, Any]:
        prep: Pipeline = pipe.named_steps["prep"]
        ct: ColumnTransformer = prep.named_steps["ct"]
        scaler: StandardScaler = prep.named_steps["scaler"]
        ridge: Ridge = pipe.named_steps["model"]

        num_imputer: SimpleImputer = ct.named_transformers_["num"].named_steps["imputer"]
        cat_pipe: Pipeline = ct.named_transformers_["cat"]
        cat_imputer: SimpleImputer = cat_pipe.named_steps["imputer"]
        ohe: OneHotEncoder = cat_pipe.named_steps["onehot"]

        feature_names: list[str] = list(numeric_cols)
        categories: dict[str, list[str]] = {}
        for col, cats in zip(categorical_cols, ohe.categories_):
            cat_list = [str(c) for c in cats]
            categories[col] = cat_list
            for c in cat_list:
                feature_names.append(f"{col}={c}")

        return {
            "target_transform": target_transform,
            "numeric_features": list(numeric_cols),
            "categorical_features": list(categorical_cols),
            "numeric_medians": {
                col: float(val) for col, val in zip(numeric_cols, num_imputer.statistics_)
            },
            "categorical_modes": {
                col: str(val) for col, val in zip(categorical_cols, cat_imputer.statistics_)
            },
            "onehot_categories": categories,
            "feature_names": feature_names,
            "scaler_means": [float(x) for x in scaler.mean_],
            "scaler_scales": [float(x) for x in scaler.scale_],
            "coefficients": [float(x) for x in ridge.coef_],
            "intercept": float(ridge.intercept_),
            "conformal_q": float(conformal_q),
        }

    return {
        "model_version": MODEL_VERSION,
        "seed": SEED,
        "target_coverage": 1.0 - CONFORMAL_ALPHA,
        "forbidden_features": sorted(FORBIDDEN_FEATURES),
        "cost": extract_submodel(
            cost_res["ridge_pipe"],
            COST_NUMERIC_FEATURES,
            COST_CATEGORICAL_FEATURES,
            cost_res["conformal"]["conformal_q"],
            "log",
        ),
        "turnaround": extract_submodel(
            turn_res["ridge_pipe"],
            TURNAROUND_NUMERIC_FEATURES,
            TURNAROUND_CATEGORICAL_FEATURES,
            turn_res["conformal"]["conformal_q"],
            "identity",
        ),
    }


def compute_group_fairness(
    X_test: pd.DataFrame,
    y_test: np.ndarray,
    y_pred: np.ndarray,
    band_low: np.ndarray,
    band_high: np.ndarray,
) -> dict[str, list[dict[str, Any]]]:
    df_eval = X_test.copy()
    df_eval["y_true"] = y_test
    df_eval["y_pred"] = y_pred
    df_eval["covered"] = (y_test >= band_low) & (y_test <= band_high)
    df_eval["system_group"] = np.where(df_eval["system"] == "allopathy", "Allopathy", "AYUSH")

    out: dict[str, list[dict[str, Any]]] = {}
    for group_col in ["city", "system_group", "hospital_tier"]:
        rows = []
        sub_df = df_eval.dropna(subset=[group_col])
        for val, grp in sub_df.groupby(group_col):
            m = compute_metrics(grp["y_true"].values, grp["y_pred"].values)
            rows.append(
                {
                    "group": str(int(val)) if group_col == "hospital_tier" else str(val),
                    "n": int(len(grp)),
                    **m,
                    "coverage": round(float(grp["covered"].mean()), 4),
                }
            )
        out[group_col] = rows
    return out


def generate_figures(
    cost_res: dict[str, Any],
    turn_res: dict[str, Any],
    X_test: pd.DataFrame,
    y_cost_test: np.ndarray,
    y_turn_test: np.ndarray,
    fairness: dict[str, list[dict[str, Any]]],
    ridge_json: dict[str, Any],
) -> None:
    """Create 9 publication-ready 300-dpi PNG figures in docs/prediction_engine/."""
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    plt.rcParams.update(
        {
            "font.size": 10,
            "axes.titlesize": 12,
            "axes.titleweight": "bold",
            "axes.labelsize": 10,
            "axes.spines.top": False,
            "axes.spines.right": False,
            "figure.facecolor": "white",
        }
    )

    # 1. Model comparison bar chart
    fig, axes = plt.subplots(1, 2, figsize=(12, 4.8), dpi=300)
    names = list(cost_res["test_metrics"].keys())
    short_names = ["Baseline", "OLS", "Ridge\n(Eq 2.2)", "Lasso", "Random\nForest", "Gradient\nBoosting"]
    cost_rmses = [cost_res["test_metrics"][n]["rmse"] for n in names]
    turn_rmses = [turn_res["test_metrics"][n]["rmse"] for n in names]
    colors = ["#94a3b8", "#64748b", "#0f766e", "#14b8a6", "#2563eb", "#1d4ed8"]

    axes[0].bar(short_names, cost_rmses, color=colors)
    axes[0].set_title("Cost Prediction RMSE on Held-Out Test Set (USD)")
    axes[0].set_ylabel("RMSE (USD)")
    axes[0].grid(axis="y", alpha=0.3)
    for i, v in enumerate(cost_rmses):
        axes[0].text(i, v + max(cost_rmses) * 0.015, f"${v:,.0f}", ha="center", fontsize=8)

    axes[1].bar(short_names, turn_rmses, color=colors)
    axes[1].set_title("Quote Turnaround RMSE on Held-Out Test Set (Hours)")
    axes[1].set_ylabel("RMSE (Hours)")
    axes[1].grid(axis="y", alpha=0.3)
    for i, v in enumerate(turn_rmses):
        axes[1].text(i, v + max(turn_rmses) * 0.015, f"{v:.2f}h", ha="center", fontsize=8)

    fig.tight_layout()
    fig.savefig(DOCS_DIR / "fig1_model_comparison.png", dpi=300)
    plt.close(fig)

    # 2. Predicted vs Actual (Ridge)
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.8), dpi=300)
    c_pred = cost_res["test_preds"]["Ridge Regression (Eq. 2.2)"]
    axes[0].scatter(y_cost_test, c_pred, alpha=0.35, s=14, color="#0f766e", edgecolors="none")
    lims = [0, max(y_cost_test.max(), c_pred.max()) * 1.05]
    axes[0].plot(lims, lims, "r--", lw=1.2, label="Ideal y = x")
    axes[0].set_title("Ridge: Predicted vs Actual Cost (USD)")
    axes[0].set_xlabel("Actual Synthetic Cost (USD)")
    axes[0].set_ylabel("Predicted Cost (USD)")
    axes[0].legend()
    axes[0].grid(alpha=0.25)

    t_pred = turn_res["test_preds"]["Ridge Regression (Eq. 2.2)"]
    axes[1].scatter(y_turn_test, t_pred, alpha=0.35, s=14, color="#2563eb", edgecolors="none")
    t_lims = [0, max(y_turn_test.max(), t_pred.max()) * 1.05]
    axes[1].plot(t_lims, t_lims, "r--", lw=1.2, label="Ideal y = x")
    axes[1].set_title("Ridge: Predicted vs Actual Turnaround (Hours)")
    axes[1].set_xlabel("Actual Synthetic Turnaround (Hours)")
    axes[1].set_ylabel("Predicted Turnaround (Hours)")
    axes[1].legend()
    axes[1].grid(alpha=0.25)

    fig.tight_layout()
    fig.savefig(DOCS_DIR / "fig2_predicted_vs_actual.png", dpi=300)
    plt.close(fig)

    # 3. Residuals
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5), dpi=300)
    log_resid = np.log(y_cost_test) - np.log(c_pred)
    axes[0].scatter(np.log(c_pred), log_resid, alpha=0.35, s=14, color="#0f766e", edgecolors="none")
    axes[0].axhline(0, color="red", linestyle="--", lw=1.2)
    axes[0].set_title("Cost Residuals in Log Space")
    axes[0].set_xlabel("Predicted log(Cost)")
    axes[0].set_ylabel("Residual: log(Actual) - log(Predicted)")
    axes[0].grid(alpha=0.25)

    t_resid = y_turn_test - t_pred
    axes[1].scatter(t_pred, t_resid, alpha=0.35, s=14, color="#2563eb", edgecolors="none")
    axes[1].axhline(0, color="red", linestyle="--", lw=1.2)
    axes[1].set_title("Turnaround Residuals (Hours)")
    axes[1].set_xlabel("Predicted Turnaround (Hours)")
    axes[1].set_ylabel("Residual (Hours)")
    axes[1].grid(alpha=0.25)

    fig.tight_layout()
    fig.savefig(DOCS_DIR / "fig3_residuals.png", dpi=300)
    plt.close(fig)

    # 4. Lambda vs 5-fold CV Error
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5), dpi=300)
    for ax, res, title, unit in [
        (axes[0], cost_res, "Cost Model: Regularisation Tuning", "CV RMSE (USD)"),
        (axes[1], turn_res, "Turnaround Model: Regularisation Tuning", "CV RMSE (Hours)"),
    ]:
        lams = [r["lambda"] for r in res["cv_curve"]]
        rmses = [r["cv_rmse"] for r in res["cv_curve"]]
        ax.semilogx(lams, rmses, marker="o", ms=4, color="#0f766e")
        ax.axvline(res["best_lambda"], color="#dc2626", linestyle="--", label=f"Best λ={res['best_lambda']:.2e}")
        ax.set_title(title)
        ax.set_xlabel("Regularisation parameter λ (log scale)")
        ax.set_ylabel(unit)
        ax.legend()
        ax.grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(DOCS_DIR / "fig4_lambda_cv_curve.png", dpi=300)
    plt.close(fig)

    # 5. Gradient Descent Convergence J(theta)
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5), dpi=300)
    for ax, res, title in [
        (axes[0], cost_res, "Cost Ridge GD Convergence (Eq. 2.2)"),
        (axes[1], turn_res, "Turnaround Ridge GD Convergence (Eq. 2.2)"),
    ]:
        hist = res["gd_cost_history"]
        ax.plot(range(1, len(hist) + 1), hist, color="#0f766e", lw=1.8)
        ax.set_yscale("log")
        ax.set_title(title)
        ax.set_xlabel("Iteration")
        ax.set_ylabel("Objective J(θ) (log scale)")
        ax.grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(DOCS_DIR / "fig5_gd_convergence.png", dpi=300)
    plt.close(fig)

    # 6. Learning Curve
    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5), dpi=300)
    for ax, res, title, ylab in [
        (axes[0], cost_res, "Cost Ridge Learning Curve (Log RMSE)", "RMSE in log(USD)"),
        (axes[1], turn_res, "Turnaround Ridge Learning Curve", "RMSE (Hours)"),
    ]:
        lc = res["learning_curve"]
        ax.plot(lc["train_sizes"], lc["train_rmse"], "o-", label="Train RMSE", color="#2563eb")
        ax.plot(lc["train_sizes"], lc["val_rmse"], "s-", label="5-Fold CV RMSE", color="#0f766e")
        ax.set_title(title)
        ax.set_xlabel("Training Examples (m)")
        ax.set_ylabel(ylab)
        ax.legend()
        ax.grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(DOCS_DIR / "fig6_learning_curve.png", dpi=300)
    plt.close(fig)

    # 7. Top Ridge Coefficients (Cost)
    f_names = np.array(ridge_json["cost"]["feature_names"])
    coefs = np.array(ridge_json["cost"]["coefficients"])
    top_idx = np.argsort(np.abs(coefs))[-18:]
    fig, ax = plt.subplots(figsize=(9, 6), dpi=300)
    vals = coefs[top_idx]
    labels = f_names[top_idx]
    bar_colors = ["#0f766e" if v >= 0 else "#dc2626" for v in vals]
    ax.barh(labels, vals, color=bar_colors)
    ax.axvline(0, color="black", lw=0.8)
    ax.set_title("Top 18 Standardised Ridge Coefficients (log Cost Model)")
    ax.set_xlabel("Standardised Coefficient θ_j")
    ax.grid(axis="x", alpha=0.25)
    fig.tight_layout()
    fig.savefig(DOCS_DIR / "fig7_ridge_coefficients.png", dpi=300)
    plt.close(fig)

    # 8. Conformal Interval Coverage
    order = np.argsort(c_pred)
    sample_idx = order[:: max(1, len(order) // 100)][:100]
    fig, ax = plt.subplots(figsize=(10.5, 4.8), dpi=300)
    x_ax = np.arange(len(sample_idx))
    low_s = cost_res["band_low_test"][sample_idx]
    high_s = cost_res["band_high_test"][sample_idx]
    pred_s = c_pred[sample_idx]
    true_s = y_cost_test[sample_idx]
    ax.fill_between(x_ax, low_s, high_s, alpha=0.25, color="#0f766e", label="80% Conformal Band")
    ax.plot(x_ax, pred_s, color="#0f766e", lw=1.4, label="Predicted Cost")
    in_b = (true_s >= low_s) & (true_s <= high_s)
    ax.scatter(x_ax[in_b], true_s[in_b], s=18, color="#15803d", label="Actual (inside band)")
    ax.scatter(x_ax[~in_b], true_s[~in_b], s=22, color="#dc2626", marker="x", label="Actual (outside band)")
    cov = cost_res["conformal"]["empirical_coverage"] * 100
    ax.set_title(f"Split Conformal Prediction Bands on Held-Out Test Sample (Empirical Coverage = {cov:.1f}%)")
    ax.set_xlabel("Test Cases (sorted by predicted cost)")
    ax.set_ylabel("Cost (USD)")
    ax.legend()
    ax.grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(DOCS_DIR / "fig8_interval_coverage.png", dpi=300)
    plt.close(fig)

    # 9. Fairness / Error by Group
    fig, axes = plt.subplots(1, 3, figsize=(13.5, 4.5), dpi=300)
    for ax, (g_key, title) in zip(
        axes,
        [("city", "MAPE by City (%)"), ("system_group", "MAPE: Allopathy vs AYUSH (%)"), ("hospital_tier", "MAPE by Hospital Tier (%)")],
    ):
        rows = fairness[g_key]
        g_labels = [r["group"] for r in rows]
        g_mapes = [r["mape_pct"] for r in rows]
        ax.bar(g_labels, g_mapes, color="#0f766e")
        ax.set_title(title)
        ax.set_ylabel("MAPE (%)")
        ax.tick_params(axis="x", rotation=30)
        ax.grid(axis="y", alpha=0.25)
    fig.tight_layout()
    fig.savefig(DOCS_DIR / "fig9_error_by_group.png", dpi=300)
    plt.close(fig)


def write_results_and_model_card(
    cost_res: dict[str, Any],
    turn_res: dict[str, Any],
    variance_stats: dict[str, float],
    fairness: dict[str, list[dict[str, Any]]],
    metrics_payload: dict[str, Any],
) -> None:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    # results_table.md
    lines = [
        "# MedGrid Prediction Engine — Evaluation Results (Synthetic Test Set, n = 750)",
        "",
        "> **Note:** All metrics below are evaluated on the held-out test split (15% = 750 rows) of the synthetic `medgrid_cases.csv` dataset (`seed=42`). They validate pipeline behaviour and mathematical properties, not real-world hospital pricing accuracy.",
        "",
        "## 1. Cost Estimation (`cost_usd`, trained on `log(cost_usd)`)",
        "",
        "| Model | MAE (USD) | RMSE (USD) | R² | MAPE (%) | MedAPE (%) |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for name, m in cost_res["test_metrics"].items():
        lines.append(
            f"| {name} | ${m['mae']:,.2f} | ${m['rmse']:,.2f} | {m['r2']:.4f} | {m['mape_pct']:.2f}% | {m['medape_pct']:.2f}% |"
        )

    lines += [
        "",
        "## 2. Quote Turnaround Estimation (`quote_turnaround_hours`)",
        "",
        "| Model | MAE (h) | RMSE (h) | R² | MAPE (%) | MedAPE (%) |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for name, m in turn_res["test_metrics"].items():
        lines.append(
            f"| {name} | {m['mae']:.2f} | {m['rmse']:.2f} | {m['r2']:.4f} | {m['mape_pct']:.2f}% | {m['medape_pct']:.2f}% |"
        )

    lines += [
        "",
        "## 3. From-Scratch Ridge Verification (Equation 2.2 vs scikit-learn)",
        "",
        f"- **Cost Ridge** (λ = {cost_res['best_lambda']:.6g}, α_sk = {cost_res['best_alpha_sklearn']:.4f}): "
        f"Closed-form max |Δθ| = `{cost_res['scratch_verification']['closed_form_max_coef_diff']:.2e}`, "
        f"Batch GD max |Δθ| = `{cost_res['scratch_verification']['gd_max_coef_diff']:.2e}`",
        f"- **Turnaround Ridge** (λ = {turn_res['best_lambda']:.6g}, α_sk = {turn_res['best_alpha_sklearn']:.4f}): "
        f"Closed-form max |Δθ| = `{turn_res['scratch_verification']['closed_form_max_coef_diff']:.2e}`, "
        f"Batch GD max |Δθ| = `{turn_res['scratch_verification']['gd_max_coef_diff']:.2e}`",
        "",
        "## 4. Split Conformal Intervals & Quote-to-Bill Variance (Equation 3.1)",
        "",
        f"- **Conformal Cost Band (target 80%):** Empirical coverage = **{cost_res['conformal']['empirical_coverage']*100:.1f}%**, "
        f"average width = **${cost_res['conformal']['avg_band_width']:,.2f}** (median width = ${cost_res['conformal']['median_band_width']:,.2f}).",
        f"- **Simulated Equation 3.1 Variance V = (B_final − Q_quoted) / Q_quoted × 100%:** "
        f"Mean V = `{variance_stats['mean_v_pct']:.2f}%`, Median V = `{variance_stats['median_v_pct']:.2f}%`, "
        f"Mean |V| = `{variance_stats['mean_abs_v_pct']:.2f}%`, SD = `{variance_stats['std_v_pct']:.2f}%`, "
        f"within [-5%, +10%] band = `{variance_stats['within_agreed_band_pct']:.1f}%`.",
        "",
        "## 5. Fairness Breakdown by Group (Cost Ridge Model)",
        "",
        "| Dimension | Group | n | MAE (USD) | MAPE (%) | MedAPE (%) | Band Coverage |",
        "|---|---|---:|---:|---:|---:|---:|",
    ]
    for dim, rows in fairness.items():
        for r in rows:
            lines.append(
                f"| {dim} | {r['group']} | {r['n']} | ${r['mae']:,.2f} | {r['mape_pct']:.2f}% | {r['medape_pct']:.2f}% | {r['coverage']*100:.1f}% |"
            )

    (DOCS_DIR / "results_table.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    # model_card.md
    card = [
        f"# Model Card — {MODEL_VERSION}",
        "",
        "- **Model Type:** Regularised Linear Regression (Ridge, Equation 2.2) over `log(cost_usd)` and `quote_turnaround_hours`, paired with split conformal prediction intervals.",
        "- **Intended Use:** Provides indicative cost estimates, cost bands, and quote-turnaround estimates in MedGrid's Discover and Quotes modules. Always labelled `Estimate`, never a final bill.",
        "- **Out-of-Scope / Prohibited Uses:** Never diagnoses, never recommends treatments, never makes clinical decisions, and never consumes insurance, income, ability-to-pay, or nationality features.",
        "- **Training Data:** Synthetic dataset `ml/data/medgrid_cases.csv` (5,000 rows, `seed=42`; 70% train / 15% val-calibration / 15% held-out test).",
        f"- **Test Performance (Cost Ridge):** MAE ${cost_res['test_metrics']['Ridge Regression (Eq. 2.2)']['mae']:,.2f}, "
        f"RMSE ${cost_res['test_metrics']['Ridge Regression (Eq. 2.2)']['rmse']:,.2f}, "
        f"R² {cost_res['test_metrics']['Ridge Regression (Eq. 2.2)']['r2']:.4f}, "
        f"MAPE {cost_res['test_metrics']['Ridge Regression (Eq. 2.2)']['mape_pct']:.2f}%.",
        f"- **Test Performance (Turnaround Ridge):** MAE {turn_res['test_metrics']['Ridge Regression (Eq. 2.2)']['mae']:.2f} h, "
        f"RMSE {turn_res['test_metrics']['Ridge Regression (Eq. 2.2)']['rmse']:.2f} h, "
        f"R² {turn_res['test_metrics']['Ridge Regression (Eq. 2.2)']['r2']:.4f}.",
        "- **Limitations:** Trained strictly on synthetic data generated from assumed Indian price ranges; real hospital pilot quotes and final invoices are required before clinical or commercial deployment.",
    ]
    (ARTIFACTS_DIR / "model_card.md").write_text("\n".join(card) + "\n", encoding="utf-8")


def main() -> None:
    if not DATA_PATH.exists():
        raise FileNotFoundError(f"Dataset not found at {DATA_PATH}. Run generate_dataset.py first.")

    df = pd.read_csv(DATA_PATH)
    assert_no_forbidden_features(list(df.columns))
    assert_no_forbidden_features(COST_FEATURES, extra_forbidden={"patient_language"})
    assert_no_forbidden_features(TURNAROUND_FEATURES)

    # 70 / 15 / 15 stratified split by treatment
    df_train, df_temp = train_test_split(
        df, test_size=0.30, stratify=df["treatment"], random_state=SEED
    )
    df_val, df_test = train_test_split(
        df_temp, test_size=0.50, stratify=df_temp["treatment"], random_state=SEED
    )

    cost_res = train_and_evaluate_target(
        "cost_usd",
        df_train[COST_FEATURES],
        df_train["cost_usd"].values,
        df_val[COST_FEATURES],
        df_val["cost_usd"].values,
        df_test[COST_FEATURES],
        df_test["cost_usd"].values,
        COST_NUMERIC_FEATURES,
        COST_CATEGORICAL_FEATURES,
        is_log_target=True,
    )

    turn_res = train_and_evaluate_target(
        "quote_turnaround_hours",
        df_train[TURNAROUND_FEATURES],
        df_train["quote_turnaround_hours"].values,
        df_val[TURNAROUND_FEATURES],
        df_val["quote_turnaround_hours"].values,
        df_test[TURNAROUND_FEATURES],
        df_test["quote_turnaround_hours"].values,
        TURNAROUND_NUMERIC_FEATURES,
        TURNAROUND_CATEGORICAL_FEATURES,
        is_log_target=False,
    )

    # Quote-to-bill variance (Eq 3.1) simulation on held-out test set
    ridge_cost_pred = cost_res["test_preds"]["Ridge Regression (Eq. 2.2)"]
    y_cost_test = df_test["cost_usd"].values
    v_arr = quote_to_bill_variance(ridge_cost_pred, y_cost_test)
    within_agreed = (v_arr >= -5.0) & (v_arr <= 10.0)
    variance_stats = {
        "mean_v_pct": round(float(np.mean(v_arr)), 4),
        "median_v_pct": round(float(np.median(v_arr)), 4),
        "std_v_pct": round(float(np.std(v_arr)), 4),
        "mean_abs_v_pct": round(float(np.mean(np.abs(v_arr))), 4),
        "p10_v_pct": round(float(np.percentile(v_arr, 10)), 4),
        "p90_v_pct": round(float(np.percentile(v_arr, 90)), 4),
        "within_agreed_band_pct": round(float(np.mean(within_agreed) * 100.0), 2),
    }

    fairness = compute_group_fairness(
        df_test[COST_FEATURES],
        y_cost_test,
        ridge_cost_pred,
        cost_res["band_low_test"],
        cost_res["band_high_test"],
    )

    ridge_json = export_ridge_json(cost_res, turn_res)

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "model_version": MODEL_VERSION,
            "cost_ridge": cost_res["ridge_pipe"],
            "cost_gbr": cost_res["models"]["Gradient Boosting"],
            "cost_conformal_q": cost_res["conformal"]["conformal_q"],
            "turnaround_ridge": turn_res["ridge_pipe"],
            "turnaround_gbr": turn_res["models"]["Gradient Boosting"],
            "turnaround_conformal_q": turn_res["conformal"]["conformal_q"],
        },
        ARTIFACTS_DIR / "model.joblib",
    )
    (ARTIFACTS_DIR / "ridge_model.json").write_text(json.dumps(ridge_json, indent=2), encoding="utf-8")

    # Export 50 held-out test rows + Python predictions for TS-vs-Python parity test
    sample_df = df_test.iloc[:50].copy()
    turn_pred_all = turn_res["test_preds"]["Ridge Regression (Eq. 2.2)"]
    sample_rows = []
    for pos, (_, row) in enumerate(sample_df.iterrows()):
        inputs = {
            k: (None if pd.isna(row[k]) else (int(row[k]) if k in ("hospital_tier", "records_complete", "season_month", "planned_stay_days") else (float(row[k]) if k == "teleconsult_wait_days" else str(row[k]))))
            for k in TURNAROUND_FEATURES
        }
        sample_rows.append(
            {
                "inputs": inputs,
                "python_prediction": {
                    "estimate_usd": float(ridge_cost_pred[pos]),
                    "band_low_usd": float(cost_res["band_low_test"][pos]),
                    "band_high_usd": float(cost_res["band_high_test"][pos]),
                    "estimated_turnaround_hours": float(turn_pred_all[pos]),
                },
            }
        )
    (ARTIFACTS_DIR / "test_sample_50.json").write_text(json.dumps(sample_rows, indent=2), encoding="utf-8")

    metrics_payload = {
        "model_version": MODEL_VERSION,
        "seed": SEED,
        "split_sizes": {"train": len(df_train), "val": len(df_val), "test": len(df_test)},
        "cost": {
            "best_lambda": cost_res["best_lambda"],
            "best_alpha_sklearn": cost_res["best_alpha_sklearn"],
            "test_metrics": cost_res["test_metrics"],
            "conformal": cost_res["conformal"],
            "scratch_verification": cost_res["scratch_verification"],
        },
        "turnaround": {
            "best_lambda": turn_res["best_lambda"],
            "best_alpha_sklearn": turn_res["best_alpha_sklearn"],
            "test_metrics": turn_res["test_metrics"],
            "conformal": turn_res["conformal"],
            "scratch_verification": turn_res["scratch_verification"],
        },
        "quote_to_bill_variance_eq31": variance_stats,
        "fairness_by_group": fairness,
    }
    (ARTIFACTS_DIR / "metrics.json").write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")

    generate_figures(
        cost_res,
        turn_res,
        df_test[COST_FEATURES],
        y_cost_test,
        df_test["quote_turnaround_hours"].values,
        fairness,
        ridge_json,
    )
    write_results_and_model_card(cost_res, turn_res, variance_stats, fairness, metrics_payload)

    print(f"Training complete. Artifacts written to {ARTIFACTS_DIR}")
    print(f"Cost Ridge Test Metrics: {cost_res['test_metrics']['Ridge Regression (Eq. 2.2)']}")
    print(f"Turnaround Ridge Test Metrics: {turn_res['test_metrics']['Ridge Regression (Eq. 2.2)']}")
    print(f"Conformal Coverage: {cost_res['conformal']}")
    print(f"Variance Eq 3.1: {variance_stats}")
    print(f"Scratch verification (Cost): {cost_res['scratch_verification']}")


if __name__ == "__main__":
    main()
