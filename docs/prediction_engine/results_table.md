# MedGrid Prediction Engine — Evaluation Results (Synthetic Test Set, n = 750)

> **Note:** All metrics below are evaluated on the held-out test split (15% = 750 rows) of the synthetic `medgrid_cases.csv` dataset (`seed=42`). They validate pipeline behaviour and mathematical properties, not real-world hospital pricing accuracy.

## 1. Cost Estimation (`cost_usd`, trained on `log(cost_usd)`)

| Model | MAE (USD) | RMSE (USD) | R² | MAPE (%) | MedAPE (%) |
|---|---:|---:|---:|---:|---:|
| Baseline (Treatment Mean) | $946.04 | $1,815.12 | 0.8985 | 18.36% | 15.01% |
| Linear Regression (OLS) | $273.16 | $499.59 | 0.9923 | 5.56% | 4.47% |
| Ridge Regression (Eq. 2.2) | $274.27 | $511.29 | 0.9919 | 5.59% | 4.41% |
| Lasso | $275.63 | $513.56 | 0.9919 | 5.61% | 4.44% |
| Random Forest | $499.09 | $1,018.84 | 0.9680 | 9.77% | 7.44% |
| Gradient Boosting | $328.24 | $685.91 | 0.9855 | 7.05% | 4.75% |

## 2. Quote Turnaround Estimation (`quote_turnaround_hours`)

| Model | MAE (h) | RMSE (h) | R² | MAPE (%) | MedAPE (%) |
|---|---:|---:|---:|---:|---:|
| Baseline (Treatment Mean) | 9.59 | 11.34 | 0.0254 | 63.92% | 48.79% |
| Linear Regression (OLS) | 2.19 | 3.14 | 0.9251 | 14.90% | 10.48% |
| Ridge Regression (Eq. 2.2) | 2.19 | 3.14 | 0.9251 | 14.90% | 10.48% |
| Lasso | 2.17 | 3.14 | 0.9254 | 14.90% | 10.13% |
| Random Forest | 2.19 | 3.11 | 0.9266 | 14.59% | 9.55% |
| Gradient Boosting | 2.13 | 3.03 | 0.9302 | 14.07% | 9.26% |

## 3. From-Scratch Ridge Verification (Equation 2.2 vs scikit-learn)

- **Cost Ridge** (λ = 0.00177828, α_sk = 12.4480): Closed-form max |Δθ| = `1.98e-13`, Batch GD max |Δθ| = `2.20e-09`
- **Turnaround Ridge** (λ = 7.86744e-05, α_sk = 0.5507): Closed-form max |Δθ| = `1.40e-11`, Batch GD max |Δθ| = `2.46e-09`

## 4. Split Conformal Intervals & Quote-to-Bill Variance (Equation 3.1)

- **Conformal Cost Band (target 80%):** Empirical coverage = **79.3%**, average width = **$853.97** (median width = $626.66).
- **Simulated Equation 3.1 Variance V = (B_final − Q_quoted) / Q_quoted × 100%:** Mean V = `-0.16%`, Median V = `-0.74%`, Mean |V| = `5.58%`, SD = `7.35%`, within [-5%, +10%] band = `68.3%`.

## 5. Fairness Breakdown by Group (Cost Ridge Model)

| Dimension | Group | n | MAE (USD) | MAPE (%) | MedAPE (%) | Band Coverage |
|---|---|---:|---:|---:|---:|---:|
| city | Bengaluru | 104 | $266.13 | 5.43% | 4.34% | 77.9% |
| city | Chennai | 127 | $231.71 | 5.65% | 4.77% | 81.1% |
| city | Delhi | 130 | $345.55 | 5.71% | 4.64% | 76.9% |
| city | Gurugram | 97 | $261.12 | 5.20% | 3.58% | 79.4% |
| city | Hyderabad | 70 | $204.25 | 4.75% | 4.15% | 90.0% |
| city | Kochi | 60 | $192.80 | 5.75% | 5.28% | 75.0% |
| city | Kolkata | 57 | $219.09 | 5.19% | 3.77% | 80.7% |
| city | Mumbai | 92 | $413.06 | 6.28% | 4.83% | 76.1% |
| system_group | AYUSH | 186 | $53.24 | 5.80% | 4.72% | 81.2% |
| system_group | Allopathy | 564 | $347.16 | 5.52% | 4.37% | 78.7% |
| hospital_tier | 1 | 250 | $356.69 | 5.52% | 4.69% | 77.6% |
| hospital_tier | 2 | 341 | $250.84 | 5.42% | 4.32% | 81.5% |
| hospital_tier | 3 | 146 | $162.50 | 5.77% | 4.71% | 78.8% |
