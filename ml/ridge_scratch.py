"""From-scratch NumPy implementation of Regularised Linear Regression (Ridge).

Matches Equation 2.2 from the MedGrid project report:
    J(theta) = (1 / 2m) * sum_i (h_theta(x^(i)) - y^(i))^2 + lambda * sum_{j>=1} theta_j^2

Note that the intercept theta_0 is NOT regularised.
When compared against scikit-learn's Ridge(alpha=alpha_sk), which minimises
    ||y - (X w + b)||_2^2 + alpha_sk * ||w||_2^2,
multiplying J(theta) by 2m shows exact equivalence when alpha_sk = 2 * m * lambda.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np


def objective_j(X: np.ndarray, y: np.ndarray, w: np.ndarray, b: float, lam: float) -> float:
    """Evaluate Equation 2.2 objective J(theta) = (1/2m) ||Xw + b - y||^2 + lam ||w||^2."""
    m = X.shape[0]
    residuals = X @ w + b - y
    mse_half = float(np.dot(residuals, residuals)) / (2.0 * m)
    reg = float(lam * np.dot(w, w))
    return mse_half + reg


@dataclass
class RidgeClosedForm:
    """Closed-form Ridge regression: theta = (X_aug^T X_aug + 2 m lam I_0)^{-1} X_aug^T y."""

    lam: float = 0.001
    coef_: np.ndarray = field(init=False, repr=False)
    intercept_: float = field(init=False)

    def fit(self, X: np.ndarray, y: np.ndarray) -> "RidgeClosedForm":
        X = np.asarray(X, dtype=np.float64)
        y = np.asarray(y, dtype=np.float64)
        m, d = X.shape
        X_aug = np.column_stack([np.ones(m, dtype=np.float64), X])
        reg_diag = np.zeros(d + 1, dtype=np.float64)
        reg_diag[1:] = 2.0 * m * self.lam
        A = X_aug.T @ X_aug + np.diag(reg_diag)
        rhs = X_aug.T @ y
        theta = np.linalg.solve(A, rhs)
        self.intercept_ = float(theta[0])
        self.coef_ = theta[1:].copy()
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        X = np.asarray(X, dtype=np.float64)
        return X @ self.coef_ + self.intercept_


@dataclass
class RidgeGradientDescent:
    """Batch Gradient Descent optimiser for Equation 2.2 with J(theta) tracking."""

    lam: float = 0.001
    lr: float = 0.08
    n_iters: int = 8000
    tol: float = 1e-13
    coef_: np.ndarray = field(init=False, repr=False)
    intercept_: float = field(init=False)
    cost_history_: list[float] = field(default_factory=list, init=False, repr=False)

    def fit(self, X: np.ndarray, y: np.ndarray) -> "RidgeGradientDescent":
        X = np.asarray(X, dtype=np.float64)
        y = np.asarray(y, dtype=np.float64)
        m, d = X.shape

        w = np.zeros(d, dtype=np.float64)
        b = 0.0
        self.cost_history_ = []

        # Pick a safe step size bounded by 1 / L where L is the Lipschitz constant of grad J
        # L = ||X||_2^2 / m + 2 * lam. Keep lr <= 0.9 / L so convergence is guaranteed.
        s_max = float(np.linalg.norm(X, ord=2))
        lipschitz = (s_max * s_max) / m + 2.0 * self.lam
        step = min(self.lr, 0.95 / max(lipschitz, 1e-12))

        prev_cost = float("inf")
        for _ in range(self.n_iters):
            residuals = X @ w + b - y
            cost = float(np.dot(residuals, residuals)) / (2.0 * m) + float(self.lam * np.dot(w, w))
            self.cost_history_.append(cost)

            grad_b = float(np.mean(residuals))
            grad_w = (X.T @ residuals) / m + 2.0 * self.lam * w

            w -= step * grad_w
            b -= step * grad_b

            if abs(prev_cost - cost) < self.tol and np.linalg.norm(grad_w) < 1e-10 and abs(grad_b) < 1e-10:
                break
            prev_cost = cost

        self.coef_ = w
        self.intercept_ = float(b)
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        X = np.asarray(X, dtype=np.float64)
        return X @ self.coef_ + self.intercept_
