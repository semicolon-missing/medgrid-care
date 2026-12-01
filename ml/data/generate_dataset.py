"""Synthetic historical case generator for the MedGrid Prediction Engine.

Generates 5,000 synthetic medical tourism case records with a fixed random seed
(seed=42) for reproducible training and evaluation of cost and turnaround models.

IMPORTANT: All rows are 100% synthetic, generated from documented assumed price
ranges and deterministic multipliers plus controlled noise. They do NOT represent
real patients, real hospital invoices, or clinical outcomes.
"""

from __future__ import annotations

import pathlib
from typing import Any

import numpy as np
import pandas as pd

SEED = 42
N_ROWS = 5000

DATA_DIR = pathlib.Path(__file__).resolve().parent
OUTPUT_CSV = DATA_DIR / "medgrid_cases.csv"

# 20 treatments across allopathy (14) and AYUSH (6) with assumed base prices (USD)
# and typical lengths of stay (days).
TREATMENT_SPECS: list[dict[str, Any]] = [
    # Allopathy (14)
    {
        "treatment": "total knee replacement",
        "system": "allopathy",
        "base_usd": 5400.0,
        "typical_stay": 5,
        "stay_min": 4,
        "stay_max": 9,
        "implant_sensitive": True,
        "weight": 0.09,
    },
    {
        "treatment": "total hip replacement",
        "system": "allopathy",
        "base_usd": 5800.0,
        "typical_stay": 5,
        "stay_min": 4,
        "stay_max": 10,
        "implant_sensitive": True,
        "weight": 0.06,
    },
    {
        "treatment": "CABG",
        "system": "allopathy",
        "base_usd": 8200.0,
        "typical_stay": 9,
        "stay_min": 6,
        "stay_max": 14,
        "implant_sensitive": True,
        "weight": 0.07,
    },
    {
        "treatment": "angioplasty/stent",
        "system": "allopathy",
        "base_usd": 3800.0,
        "typical_stay": 3,
        "stay_min": 2,
        "stay_max": 6,
        "implant_sensitive": True,
        "weight": 0.06,
    },
    {
        "treatment": "heart valve replacement",
        "system": "allopathy",
        "base_usd": 9000.0,
        "typical_stay": 9,
        "stay_min": 7,
        "stay_max": 14,
        "implant_sensitive": True,
        "weight": 0.04,
    },
    {
        "treatment": "kidney transplant",
        "system": "allopathy",
        "base_usd": 13500.0,
        "typical_stay": 14,
        "stay_min": 10,
        "stay_max": 21,
        "implant_sensitive": False,
        "weight": 0.03,
    },
    {
        "treatment": "liver transplant",
        "system": "allopathy",
        "base_usd": 26500.0,
        "typical_stay": 21,
        "stay_min": 15,
        "stay_max": 30,
        "implant_sensitive": False,
        "weight": 0.025,
    },
    {
        "treatment": "cataract surgery",
        "system": "allopathy",
        "base_usd": 920.0,
        "typical_stay": 1,
        "stay_min": 1,
        "stay_max": 3,
        "implant_sensitive": True,
        "weight": 0.075,
    },
    {
        "treatment": "spine fusion",
        "system": "allopathy",
        "base_usd": 6400.0,
        "typical_stay": 6,
        "stay_min": 4,
        "stay_max": 11,
        "implant_sensitive": True,
        "weight": 0.045,
    },
    {
        "treatment": "IVF cycle",
        "system": "allopathy",
        "base_usd": 3900.0,
        "typical_stay": 21,
        "stay_min": 14,
        "stay_max": 28,
        "implant_sensitive": False,
        "weight": 0.06,
    },
    {
        "treatment": "dental implant",
        "system": "allopathy",
        "base_usd": 850.0,
        "typical_stay": 3,
        "stay_min": 2,
        "stay_max": 7,
        "implant_sensitive": True,
        "weight": 0.055,
    },
    {
        "treatment": "bariatric surgery",
        "system": "allopathy",
        "base_usd": 5300.0,
        "typical_stay": 4,
        "stay_min": 3,
        "stay_max": 8,
        "implant_sensitive": True,
        "weight": 0.04,
    },
    {
        "treatment": "cancer chemo cycle",
        "system": "allopathy",
        "base_usd": 1750.0,
        "typical_stay": 3,
        "stay_min": 1,
        "stay_max": 5,
        "implant_sensitive": False,
        "weight": 0.05,
    },
    {
        "treatment": "hernia repair",
        "system": "allopathy",
        "base_usd": 2100.0,
        "typical_stay": 2,
        "stay_min": 1,
        "stay_max": 5,
        "implant_sensitive": True,
        "weight": 0.05,
    },
    # AYUSH (6)
    {
        "treatment": "Panchakarma",
        "system": "ayurveda",
        "base_usd": 1500.0,
        "typical_stay": 14,
        "stay_min": 7,
        "stay_max": 21,
        "implant_sensitive": False,
        "weight": 0.07,
    },
    {
        "treatment": "Ayurvedic joint-care programme",
        "system": "ayurveda",
        "base_usd": 1150.0,
        "typical_stay": 14,
        "stay_min": 7,
        "stay_max": 21,
        "implant_sensitive": False,
        "weight": 0.04,
    },
    {
        "treatment": "Yoga and naturopathy retreat",
        "system": "yoga_naturopathy",
        "base_usd": 750.0,
        "typical_stay": 7,
        "stay_min": 5,
        "stay_max": 14,
        "implant_sensitive": False,
        "weight": 0.05,
    },
    {
        "treatment": "Unani therapy",
        "system": "unani",
        "base_usd": 380.0,
        "typical_stay": 7,
        "stay_min": 3,
        "stay_max": 14,
        "implant_sensitive": False,
        "weight": 0.03,
    },
    {
        "treatment": "Siddha therapy",
        "system": "siddha",
        "base_usd": 420.0,
        "typical_stay": 7,
        "stay_min": 3,
        "stay_max": 14,
        "implant_sensitive": False,
        "weight": 0.03,
    },
    {
        "treatment": "Homoeopathy programme",
        "system": "homoeopathy",
        "base_usd": 280.0,
        "typical_stay": 7,
        "stay_min": 3,
        "stay_max": 14,
        "implant_sensitive": False,
        "weight": 0.03,
    },
]

CITIES = ["Delhi", "Gurugram", "Mumbai", "Chennai", "Bengaluru", "Hyderabad", "Kochi", "Kolkata"]
CITY_MULT = {
    "Delhi": 1.04,
    "Gurugram": 1.06,
    "Mumbai": 1.10,
    "Chennai": 0.96,
    "Bengaluru": 1.02,
    "Hyderabad": 0.95,
    "Kochi": 0.92,
    "Kolkata": 0.90,
}

TIER_MULT = {1: 1.13, 2: 1.00, 3: 0.88}
ACCREDITATION_MULT = {"JCI+NABH": 1.08, "NABH": 1.00, "none": 0.94}
ROOM_TYPES = ["general", "semi-private", "private", "deluxe"]
ROOM_MULT = {"general": 0.90, "semi-private": 1.00, "private": 1.10, "deluxe": 1.22}
COMPLEXITY_BANDS = ["low", "medium", "high"]
COMPLEXITY_MULT = {"low": 0.92, "medium": 1.00, "high": 1.18}
GRADES = ["standard", "premium"]
LANGUAGES = ["English", "Arabic", "French", "Russian", "Swahili", "Bengali", "Hindi"]
LANG_DELAY_HOURS = {
    "English": 0.0,
    "Hindi": 0.4,
    "Arabic": 3.5,
    "French": 2.8,
    "Russian": 3.2,
    "Swahili": 3.8,
    "Bengali": 1.8,
}

# Forbidden columns must NEVER appear in the generated dataset or feature list.
FORBIDDEN_COLUMNS = {
    "insurance",
    "insurance_status",
    "ability_to_pay",
    "income",
    "nationality",
    "country",
    "payment_method",
}


def generate_cases(n_rows: int = N_ROWS, seed: int = SEED) -> pd.DataFrame:
    """Generate synthetic historical MedGrid cases deterministically."""
    rng = np.random.default_rng(seed)

    weights = np.array([t["weight"] for t in TREATMENT_SPECS], dtype=float)
    weights /= weights.sum()
    spec_indices = rng.choice(len(TREATMENT_SPECS), size=n_rows, p=weights)

    rows: list[dict[str, Any]] = []
    for idx in spec_indices:
        spec = TREATMENT_SPECS[int(idx)]
        system = spec["system"]
        is_allopathy = system == "allopathy"

        # City distribution: Kochi/Chennai slightly higher for Ayurveda/Siddha
        if system in ("ayurveda", "siddha"):
            city_probs = [0.12, 0.06, 0.08, 0.24, 0.12, 0.10, 0.22, 0.06]
        elif system == "homoeopathy":
            city_probs = [0.16, 0.08, 0.14, 0.10, 0.12, 0.10, 0.08, 0.22]
        else:
            city_probs = [0.18, 0.14, 0.16, 0.14, 0.14, 0.10, 0.07, 0.07]
        city = str(rng.choice(CITIES, p=city_probs))

        # Hospital tier (1 = flagship quaternary/tertiary, 2 = multispecialty, 3 = regional/clinic)
        if city in ("Delhi", "Gurugram", "Mumbai", "Bengaluru", "Chennai"):
            tier_probs = [0.42, 0.43, 0.15] if is_allopathy else [0.22, 0.48, 0.30]
        else:
            tier_probs = [0.25, 0.50, 0.25] if is_allopathy else [0.15, 0.45, 0.40]
        hospital_tier = int(rng.choice([1, 2, 3], p=tier_probs))

        # Accreditation correlated with tier and system
        if not is_allopathy:
            acc_probs = [0.05, 0.55, 0.40]
        elif hospital_tier == 1:
            acc_probs = [0.68, 0.30, 0.02]
        elif hospital_tier == 2:
            acc_probs = [0.18, 0.72, 0.10]
        else:
            acc_probs = [0.02, 0.58, 0.40]
        accreditation = str(rng.choice(["JCI+NABH", "NABH", "none"], p=acc_probs))

        # Room type
        room_type = str(rng.choice(ROOM_TYPES, p=[0.18, 0.34, 0.32, 0.16]))

        # Coarse administrative complexity band (NOT a diagnosis)
        complexity_band = str(rng.choice(COMPLEXITY_BANDS, p=[0.30, 0.50, 0.20]))

        # Planned stay days around typical stay, shifted slightly by complexity
        comp_stay_shift = {"low": -1, "medium": 0, "high": 2}[complexity_band]
        raw_stay = spec["typical_stay"] + comp_stay_shift + int(rng.integers(-1, 3))
        planned_stay_days = int(np.clip(raw_stay, spec["stay_min"], spec["stay_max"]))

        # Implant or consumable grade
        grade = str(rng.choice(GRADES, p=[0.65, 0.35]))

        # Records complete (0/1) and teleconsult wait days
        records_complete = int(rng.choice([0, 1], p=[0.28, 0.72]))
        base_wait = 1.5 if records_complete == 1 else 4.2
        teleconsult_wait_days = round(
            float(np.clip(rng.gamma(shape=2.5, scale=base_wait / 2.5), 0.5, 14.0)), 1
        )

        # Patient language (used ONLY for turnaround target, never for cost)
        patient_language = str(rng.choice(LANGUAGES, p=[0.36, 0.16, 0.11, 0.09, 0.10, 0.10, 0.08]))
        season_month = int(rng.integers(1, 13))

        # --- Cost DGP (USD) ---
        grade_mult = 1.0
        if grade == "premium":
            grade_mult = 1.15 if spec["implant_sensitive"] else 1.04

        stay_delta = planned_stay_days - spec["typical_stay"]
        stay_mult = float(np.clip(1.0 + 0.018 * stay_delta, 0.85, 1.30))

        # Mild seasonal demand adjustment in peak medical travel months (Nov-Feb)
        season_cost_mult = 1.02 if season_month in (11, 12, 1, 2) else 1.00

        expected_cost = (
            spec["base_usd"]
            * CITY_MULT[city]
            * TIER_MULT[hospital_tier]
            * ACCREDITATION_MULT[accreditation]
            * ROOM_MULT[room_type]
            * COMPLEXITY_MULT[complexity_band]
            * grade_mult
            * stay_mult
            * season_cost_mult
        )
        # Multiplicative log-normal noise -> heteroscedastic in USD, homoscedastic in log(cost)
        log_noise = float(rng.normal(0.0, 0.055))
        cost_usd = round(float(expected_cost * np.exp(log_noise)), 2)

        # --- Quote turnaround DGP (hours) ---
        tier_turnaround = {1: 5.5, 2: 8.5, 3: 13.0}[hospital_tier]
        missing_penalty = 0.0 if records_complete == 1 else 22.0
        system_turnaround = 0.0 if is_allopathy else 2.5
        season_turnaround = 2.5 if season_month in (11, 12, 1, 2) else 0.5
        expected_turnaround = (
            tier_turnaround
            + missing_penalty
            + system_turnaround
            + LANG_DELAY_HOURS[patient_language]
            + season_turnaround
            + 0.6 * teleconsult_wait_days
        )
        turnaround_noise = float(rng.normal(0.0, 1.8 if records_complete == 1 else 3.2))
        quote_turnaround_hours = round(float(np.clip(expected_turnaround + turnaround_noise, 1.0, 96.0)), 2)

        rows.append(
            {
                "treatment": spec["treatment"],
                "system": system,
                "city": city,
                "hospital_tier": hospital_tier,
                "accreditation": accreditation,
                "room_type": room_type,
                "planned_stay_days": planned_stay_days,
                "complexity_band": complexity_band,
                "implant_or_consumable_grade": grade,
                "records_complete": records_complete,
                "teleconsult_wait_days": teleconsult_wait_days,
                "patient_language": patient_language,
                "season_month": season_month,
                "cost_usd": cost_usd,
                "quote_turnaround_hours": quote_turnaround_hours,
            }
        )

    df = pd.DataFrame(rows)

    # Inject a few realistic outliers (~0.6% = 30 rows) for complication / holiday backlog
    outlier_idx = rng.choice(n_rows, size=30, replace=False)
    for i in outlier_idx[:15]:
        df.loc[i, "cost_usd"] = round(float(df.loc[i, "cost_usd"] * rng.uniform(1.38, 1.65)), 2)
    for i in outlier_idx[15:]:
        df.loc[i, "quote_turnaround_hours"] = round(
            float(np.clip(df.loc[i, "quote_turnaround_hours"] * rng.uniform(1.6, 2.2), 2.0, 120.0)),
            2,
        )

    # Inject ~2% missing values across non-stratification feature columns so preprocessing
    # (median imputation / categorical imputation) is genuinely exercised.
    imputable_cols = [
        "city",
        "hospital_tier",
        "accreditation",
        "room_type",
        "planned_stay_days",
        "complexity_band",
        "implant_or_consumable_grade",
        "records_complete",
        "teleconsult_wait_days",
        "patient_language",
        "season_month",
    ]
    for col in imputable_cols:
        mask = rng.random(n_rows) < 0.02
        df.loc[mask, col] = np.nan

    assert FORBIDDEN_COLUMNS.isdisjoint(set(df.columns)), "Forbidden column found!"
    return df


def main() -> None:
    df = generate_cases()
    OUTPUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUTPUT_CSV, index=False)
    missing_rate = df.isna().sum().sum() / (df.shape[0] * (df.shape[1] - 2))
    print(f"Saved {len(df)} synthetic cases to {OUTPUT_CSV}")
    print(f"Overall feature missing rate: {missing_rate:.2%}")
    print(f"Cost USD summary:\n{df['cost_usd'].describe().round(2)}")
    print(f"Turnaround hours summary:\n{df['quote_turnaround_hours'].describe().round(2)}")


if __name__ == "__main__":
    main()
