# Model Card — medgrid-ridge-v1.0.0

- **Model Type:** Regularised Linear Regression (Ridge, Equation 2.2) over `log(cost_usd)` and `quote_turnaround_hours`, paired with split conformal prediction intervals.
- **Intended Use:** Provides indicative cost estimates, cost bands, and quote-turnaround estimates in MedGrid's Discover and Quotes modules. Always labelled `Estimate`, never a final bill.
- **Out-of-Scope / Prohibited Uses:** Never diagnoses, never recommends treatments, never makes clinical decisions, and never consumes insurance, income, ability-to-pay, or nationality features.
- **Training Data:** Synthetic dataset `ml/data/medgrid_cases.csv` (5,000 rows, `seed=42`; 70% train / 15% val-calibration / 15% held-out test).
- **Test Performance (Cost Ridge):** MAE $274.27, RMSE $511.29, R² 0.9919, MAPE 5.59%.
- **Test Performance (Turnaround Ridge):** MAE 2.19 h, RMSE 3.14 h, R² 0.9251.
- **Limitations:** Trained strictly on synthetic data generated from assumed Indian price ranges; real hospital pilot quotes and final invoices are required before clinical or commercial deployment.
