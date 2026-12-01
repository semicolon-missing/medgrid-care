# MedGrid Synthetic Case Dataset — Data Card

> **IMPORTANT DISCLAIMER:** This dataset (`ml/data/medgrid_cases.csv`) is **100% synthetic**, generated deterministically with `seed=42` (`ml/data/generate_dataset.py`) from assumed Indian medical-tourism price ranges and administrative heuristics. **It does NOT contain real patient data, real hospital invoices, or clinical outcomes.** Model metrics measured on this dataset reflect performance on the synthetic generator only and must never be presented as real-world clinical or financial accuracy.

---

## 1. Purpose and Scope

MedGrid's Prediction Engine provides **indicative cost and quote-turnaround estimates** for international patients exploring Allopathy and AYUSH care in India. In line with MedGrid's non-negotiable safety rules:

1. **AI never diagnoses and never makes medical decisions.** Only administrative and package-level inputs are used; `complexity_band` is a coarse administrative band from a pre-assessment, not a diagnosis.
2. **Non-discriminatory fairness constraints.** Insurance status, ability to pay, income, and patient nationality/country are **strictly excluded** from the dataset and feature pipelines.
3. **Deterministic and reproducible.** Generated with `numpy.random.default_rng(42)` across `N = 5,000` rows.
4. **Outputs are always labelled "Estimate"**, never final bills.

---

## 2. Dataset Summary

- **File:** `ml/data/medgrid_cases.csv`
- **Rows:** 5,000 synthetic cases
- **Random seed:** `42`
- **Missing values:** ~2% injected independently across 11 non-stratification feature columns (`city`, `hospital_tier`, `accreditation`, `room_type`, `planned_stay_days`, `complexity_band`, `implant_or_consumable_grade`, `records_complete`, `teleconsult_wait_days`, `patient_language`, `season_month`). `treatment` and `system` are kept complete to enable stratified 70/15/15 splitting.
- **Outliers:** 30 outlier cases (~0.6%): 15 cost outliers (`1.38x–1.65x` multiplier simulating unforeseen ICU/implant escalation) and 15 turnaround outliers (`1.6x–2.2x` multiplier simulating holiday/document backlog).

---

## 3. Feature Schema

| Feature | Type | Values / Range | Used for Cost? | Used for Turnaround? | Notes |
|---|---|---|---|---|---|
| `treatment` | Categorical | 20 procedures/programmes (14 Allopathy, 6 AYUSH) | Yes | Yes | Stratified split key |
| `system` | Categorical | `allopathy`, `ayurveda`, `yoga_naturopathy`, `unani`, `siddha`, `homoeopathy` | Yes | Yes | Medical system |
| `city` | Categorical | `Delhi`, `Gurugram`, `Mumbai`, `Chennai`, `Bengaluru`, `Hyderabad`, `Kochi`, `Kolkata` | Yes | Yes | City cost index |
| `hospital_tier` | Numeric / Ordinal | `1` (quaternary flagship), `2` (multispecialty), `3` (regional/clinic) | Yes | Yes | Facility tier |
| `accreditation` | Categorical | `JCI+NABH`, `NABH`, `none` | Yes | Yes | Quality accreditation |
| `room_type` | Categorical | `general`, `semi-private`, `private`, `deluxe` | Yes | Yes | Accommodation tier |
| `planned_stay_days` | Numeric (int) | 1 to 30 days (treatment-dependent) | Yes | Yes | Planned stay length |
| `complexity_band` | Categorical | `low`, `medium`, `high` | Yes | Yes | Coarse pre-assessment admin band, **not a diagnosis** |
| `implant_or_consumable_grade` | Categorical | `standard`, `premium` | Yes | Yes | Implant/consumable or formulation tier |
| `records_complete` | Binary (`0`/`1`) | `0` (missing files), `1` (all required files provided) | Yes | Yes | Major driver of turnaround |
| `teleconsult_wait_days` | Numeric (float) | 0.5 to 14.0 days | Yes | Yes | Scheduling wait time |
| `patient_language` | Categorical | `English`, `Arabic`, `French`, `Russian`, `Swahili`, `Bengali`, `Hindi` | **No** | Yes | Quote template / translation turnaround only |
| `season_month` | Numeric (int) | 1 to 12 | Yes | Yes | Peak winter season (Nov–Feb) surcharge/queue |

### Explicitly Excluded Attributes
The following attributes are **never collected or included** in any model:
- `insurance` / `insurance_status`
- `ability_to_pay`
- `income`
- `nationality` / `country`
- `payment_method`

---

## 4. Assumed Cost Ranges and Generative Equations

### 4.1 Target 1: `cost_usd`
Each treatment has an assumed base package cost (USD) and typical stay length:

| Treatment | System | Base Price (USD) | Typical Stay (days) | Approx. Generated Range (USD) |
|---|---|---:|---:|---|
| Total knee replacement | allopathy | 5,400 | 5 | ~3,800 – 9,200 |
| Total hip replacement | allopathy | 5,800 | 5 | ~4,100 – 9,800 |
| CABG | allopathy | 8,200 | 9 | ~5,800 – 14,800 |
| Angioplasty/stent | allopathy | 3,800 | 3 | ~2,700 – 6,500 |
| Heart valve replacement | allopathy | 9,000 | 9 | ~6,400 – 15,800 |
| Kidney transplant | allopathy | 13,500 | 14 | ~9,500 – 22,500 |
| Liver transplant | allopathy | 26,500 | 21 | ~18,500 – 42,000 |
| Cataract surgery | allopathy | 920 | 1 | ~620 – 1,550 |
| Spine fusion | allopathy | 6,400 | 6 | ~4,500 – 11,000 |
| IVF cycle | allopathy | 3,900 | 21 | ~2,700 – 6,500 |
| Dental implant | allopathy | 850 | 3 | ~580 – 1,450 |
| Bariatric surgery | allopathy | 5,300 | 4 | ~3,700 – 9,000 |
| Cancer chemo cycle | allopathy | 1,750 | 3 | ~1,200 – 2,900 |
| Hernia repair | allopathy | 2,100 | 2 | ~1,450 – 3,600 |
| Panchakarma | ayurveda | 1,500 | 14 | ~950 – 2,500 (~$70–$140/day) |
| Ayurvedic joint-care programme | ayurveda | 1,150 | 14 | ~750 – 1,900 (~$55–$115/day) |
| Yoga and naturopathy retreat | yoga_naturopathy | 750 | 7 | ~480 – 1,250 (~$65–$125/day) |
| Unani therapy | unani | 380 | 7 | ~240 – 650 (~$35–$80/day) |
| Siddha therapy | siddha | 420 | 7 | ~270 – 720 (~$40–$90/day) |
| Homoeopathy programme | homoeopathy | 280 | 7 | ~180 – 480 (~$25–$60/day) |

**Multiplicative factors:**
- **City:** Kolkata `0.90`, Kochi `0.92`, Hyderabad `0.95`, Chennai `0.96`, Bengaluru `1.02`, Delhi `1.04`, Gurugram `1.06`, Mumbai `1.10`.
- **Hospital Tier:** Tier 1 `1.13`, Tier 2 `1.00`, Tier 3 `0.88`.
- **Accreditation:** `JCI+NABH` `1.08`, `NABH` `1.00`, `none` `0.94`.
- **Room Type:** `general` `0.90`, `semi-private` `1.00`, `private` `1.10`, `deluxe` `1.22`.
- **Complexity Band:** `low` `0.92`, `medium` `1.00`, `high` `1.18`.
- **Implant/Consumable Grade (`premium`):** `1.15` for implant/procedural allopathy treatments; `1.04` otherwise.
- **Stay Deviation:** `clip(1.0 + 0.018 * (planned_stay_days - typical_stay), 0.85, 1.30)`.
- **Season:** `1.02` in peak winter months (Nov–Feb), `1.00` otherwise.
- **Noise:** Multiplicative log-normal noise $\exp(\varepsilon)$ with $\varepsilon \sim \mathcal{N}(0, 0.055^2)$, producing realistic heteroscedastic dollar variance (higher-cost procedures exhibit larger absolute USD spread).

### 4.2 Target 2: `quote_turnaround_hours`
Represents hours from enquiry submission to free quote issuance:
- **Hospital Tier base:** Tier 1 `5.5 h`, Tier 2 `8.5 h`, Tier 3 `13.0 h`.
- **Records completeness:** `+22.0 h` when `records_complete == 0` (chasing missing medical files).
- **System:** `+2.5 h` for AYUSH centres.
- **Patient language:** `+0.0 h` (English), `+0.4 h` (Hindi), `+1.8 h` (Bengali), `+2.8 h` (French), `+3.2 h` (Russian), `+3.5 h` (Arabic), `+3.8 h` (Swahili).
- **Peak season (Nov–Feb):** `+2.5 h` vs `+0.5 h` off-peak.
- **Teleconsult wait coupling:** `+0.6 * teleconsult_wait_days`.
- **Noise:** $\mathcal{N}(0, 1.8^2)$ when records are complete, $\mathcal{N}(0, 3.2^2)$ when incomplete, clipped to `[1.0, 96.0]` hours (before outliers).
