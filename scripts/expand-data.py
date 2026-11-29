#!/usr/bin/env python3
"""
Expand medgrid.json with 10 more hospitals, more AYUSH programmes/practitioners,
3 more treatments, 5 more packages, and 4 more allopathy doctors.
"""

import json
import os

DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "src", "data", "medgrid.json")

with open(DATA_PATH, "r", encoding="utf-8") as f:
    data = json.load(f)

# ─────────────────────────────────────────────────────────────────
# 1. NEW HOSPITALS (fac_14 through fac_23 to avoid ID conflicts)
# The brief asked for fac_11-fac_20 but fac_11, fac_12, fac_13 already exist.
# We use fac_14-fac_23 so total reaches 20.
# ─────────────────────────────────────────────────────────────────
NEW_HOSPITALS = [
    {
        "id": "fac_14",
        "name": "Tata Memorial Hospital",
        "city": "Mumbai",
        "accreditation": "NABH accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 629,
        "bedsAvailable": 12,
        "specialties": ["Oncology", "Radiation oncology", "Surgical oncology", "Emergency medicine"],
        "languages": ["English", "Hindi", "Marathi"],
        "erAvailable": True,
        "lat": 18.9985,
        "lng": 72.8128
    },
    {
        "id": "fac_15",
        "name": "Sri Ramachandra Medical Centre",
        "city": "Chennai",
        "accreditation": "NABH & JCI accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 1800,
        "bedsAvailable": 20,
        "specialties": ["Cardiology", "Neurology", "Gastroenterology", "Transplants", "Emergency medicine"],
        "languages": ["English", "Tamil", "Hindi"],
        "erAvailable": True,
        "lat": 13.0348,
        "lng": 80.1772
    },
    {
        "id": "fac_16",
        "name": "Amrita Institute of Medical Sciences",
        "city": "Kochi",
        "accreditation": "NABH accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 1350,
        "bedsAvailable": 18,
        "specialties": ["Cardiology", "Neurology", "Oncology", "Nephrology", "Emergency medicine"],
        "languages": ["English", "Malayalam", "Hindi"],
        "erAvailable": True,
        "lat": 10.0288,
        "lng": 76.3344
    },
    {
        "id": "fac_17",
        "name": "Ruby Hall Clinic",
        "city": "Pune",
        "accreditation": "NABH accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 650,
        "bedsAvailable": 15,
        "specialties": ["Orthopaedics", "Cardiology", "Neurology", "Emergency medicine"],
        "languages": ["English", "Marathi", "Hindi"],
        "erAvailable": True,
        "lat": 18.5285,
        "lng": 73.8783
    },
    {
        "id": "fac_18",
        "name": "Yashoda Hospitals",
        "city": "Hyderabad",
        "accreditation": "NABH accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 900,
        "bedsAvailable": 22,
        "specialties": ["Cardiology", "Gastroenterology", "Orthopaedics", "Emergency medicine"],
        "languages": ["English", "Telugu", "Hindi"],
        "erAvailable": True,
        "lat": 17.4274,
        "lng": 78.4482
    },
    {
        "id": "fac_19",
        "name": "Global Hospitals",
        "city": "Mumbai",
        "accreditation": "NABH accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 450,
        "bedsAvailable": 10,
        "specialties": ["Transplants", "Cardiology", "Oncology", "Emergency medicine"],
        "languages": ["English", "Hindi", "Marathi"],
        "erAvailable": True,
        "lat": 19.0196,
        "lng": 72.8479
    },
    {
        "id": "fac_20",
        "name": "BLK-Max Super Speciality Hospital",
        "city": "New Delhi",
        "accreditation": "NABH & JCI accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 650,
        "bedsAvailable": 14,
        "specialties": ["Neurology", "Orthopaedics", "Cardiology", "Oncology", "Emergency medicine"],
        "languages": ["English", "Hindi", "Punjabi"],
        "erAvailable": True,
        "lat": 28.6513,
        "lng": 77.1747
    },
    {
        "id": "fac_21",
        "name": "Lilavati Hospital",
        "city": "Mumbai",
        "accreditation": "NABH accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 323,
        "bedsAvailable": 8,
        "specialties": ["Cardiology", "Orthopaedics", "Neurology", "Emergency medicine"],
        "languages": ["English", "Hindi", "Marathi", "Gujarati"],
        "erAvailable": True,
        "lat": 19.0511,
        "lng": 72.8259
    },
    {
        "id": "fac_22",
        "name": "Hinduja Hospital",
        "city": "Mumbai",
        "accreditation": "NABH accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 350,
        "bedsAvailable": 9,
        "specialties": ["Cardiology", "Gastroenterology", "Pulmonology", "Emergency medicine"],
        "languages": ["English", "Hindi", "Marathi", "Sindhi"],
        "erAvailable": True,
        "lat": 19.0433,
        "lng": 72.8456
    },
    {
        "id": "fac_23",
        "name": "Christian Medical College",
        "city": "Vellore",
        "accreditation": "NABH accredited",
        "verified": True,
        "verificationSource": "Official provider directory (src_hosp)",
        "bedsTotal": 2700,
        "bedsAvailable": 35,
        "specialties": ["Cardiology", "Neurology", "Orthopaedics", "Nephrology", "Emergency medicine"],
        "languages": ["English", "Tamil", "Hindi"],
        "erAvailable": True,
        "lat": 12.9344,
        "lng": 79.1333
    },
]

# Avoid duplicates — only add hospitals whose IDs are not already present
existing_hosp_ids = {h["id"] for h in data["hospitals"]}
for hosp in NEW_HOSPITALS:
    if hosp["id"] not in existing_hosp_ids:
        data["hospitals"].append(hosp)

# ─────────────────────────────────────────────────────────────────
# 2. NEW TREATMENTS (trt_06, trt_07, trt_08)
# ─────────────────────────────────────────────────────────────────
NEW_TREATMENTS = [
    {
        "id": "trt_06",
        "name": "Liver transplant",
        "system": "allopathy",
        "description": "Surgical replacement of a diseased liver with a healthy donor liver, performed for end-stage liver disease, acute liver failure or hepatocellular carcinoma.",
        "typicalDays": 21,
        "keywords": ["liver", "transplant", "hepatology", "liver failure", "LDLT"]
    },
    {
        "id": "trt_07",
        "name": "Spine surgery (lumbar discectomy)",
        "system": "allopathy",
        "description": "Minimally invasive or open surgical removal of a herniated intervertebral disc fragment to relieve nerve compression and back pain.",
        "typicalDays": 10,
        "keywords": ["spine", "back pain", "disc", "lumbar", "discectomy", "herniated disc"]
    },
    {
        "id": "trt_08",
        "name": "Cancer treatment (chemotherapy protocol)",
        "system": "allopathy",
        "description": "Systemic administration of cytotoxic agents according to a structured protocol for treatment of malignant tumours, combined with supportive oncology care.",
        "typicalDays": 30,
        "keywords": ["cancer", "chemotherapy", "oncology", "tumour", "chemo", "cytotoxic"]
    },
]

existing_trt_ids = {t["id"] for t in data["treatments"]}
for trt in NEW_TREATMENTS:
    if trt["id"] not in existing_trt_ids:
        data["treatments"].append(trt)

# ─────────────────────────────────────────────────────────────────
# 3. NEW PACKAGES (pkg_06 through pkg_10)
# ─────────────────────────────────────────────────────────────────
NEW_PACKAGES = [
    {
        "id": "pkg_06",
        "treatmentId": "trt_06",
        "hospitalId": "fac_14",
        "priceUSD": 18000,
        "isAssumption": True,
        "inclusions": [
            "Pre-operative hepatology workup and imaging",
            "Living-donor or cadaveric liver transplant surgical team fees",
            "ICU stay (7 nights) and step-down ward (10 nights)",
            "Immunosuppression initiation and monitoring",
            "Post-operative hepatology review and discharge plan"
        ],
        "exclusions": [
            "Donor evaluation, work-up and care costs",
            "Long-term immunosuppressant drug supply post-discharge",
            "Re-transplantation or graft failure management",
            "International travel, visa and attendant accommodation"
        ],
        "stayDays": 21
    },
    {
        "id": "pkg_07",
        "treatmentId": "trt_07",
        "hospitalId": "fac_20",
        "priceUSD": 4500,
        "isAssumption": True,
        "inclusions": [
            "Pre-operative MRI and neurological assessment",
            "Spine surgeon and neuroanesthesia team fees",
            "Operating theatre, fluoroscopy and implant charges",
            "In-hospital physiotherapy (2 sessions)",
            "Private room accommodation (5 nights)"
        ],
        "exclusions": [
            "Spinal instrumentation or fusion implants if required",
            "Prolonged neurorehabilitation beyond discharge",
            "Pre-existing neuropathy or comorbidity management",
            "International travel and visa expenses"
        ],
        "stayDays": 7
    },
    {
        "id": "pkg_08",
        "treatmentId": "trt_08",
        "hospitalId": "fac_14",
        "priceUSD": 8000,
        "isAssumption": True,
        "inclusions": [
            "Oncology consultation and staging workup",
            "Chemotherapy drugs for one standard protocol cycle",
            "Day-care infusion suite and nursing care",
            "Haematology monitoring and anti-emetic support",
            "Oncologist review at cycle completion"
        ],
        "exclusions": [
            "Targeted therapy or immunotherapy agents beyond standard protocol",
            "Radiation oncology sessions",
            "Bone marrow support growth factors beyond one cycle",
            "International travel and accommodation for accompanying carers"
        ],
        "stayDays": 30
    },
    {
        "id": "pkg_09",
        "treatmentId": "trt_01",
        "hospitalId": "fac_18",
        "priceUSD": 7000,
        "isAssumption": True,
        "inclusions": [
            "Cardiac surgery suite and heart-lung bypass apparatus",
            "Cardiothoracic surgical team and cardiac anaesthesia fees",
            "Cardiac care unit stay (2 nights) and private room (5 nights)",
            "Standard pre-operative diagnostics and blood work",
            "Post-operative cardiac rehabilitation counseling"
        ],
        "exclusions": [
            "Emergency intra-aortic balloon pump support",
            "Blood products beyond 2 units",
            "Specialist cardiac medications not in standard formulary",
            "International travel, visa and attendant accommodation"
        ],
        "stayDays": 7
    },
    {
        "id": "pkg_10",
        "treatmentId": "trt_02",
        "hospitalId": "fac_17",
        "priceUSD": 5500,
        "isAssumption": True,
        "inclusions": [
            "Orthopaedic surgeon and surgical team fees",
            "Operating theatre and anaesthesia charges",
            "Cemented or cementless knee prosthesis (standard grade)",
            "Single room accommodation (5 nights)",
            "In-hospital physiotherapy and gait training"
        ],
        "exclusions": [
            "Revision implant or bilateral same-admission replacement",
            "Robotic assistance surcharge if requested",
            "Pre-existing comorbidity investigations",
            "International travel, visa and attendant costs"
        ],
        "stayDays": 5
    },
]

existing_pkg_ids = {p["id"] for p in data["packages"]}
for pkg in NEW_PACKAGES:
    if pkg["id"] not in existing_pkg_ids:
        data["packages"].append(pkg)

# ─────────────────────────────────────────────────────────────────
# 4. NEW AYUSH PRACTITIONERS (doc_13 through doc_22)
# Note: doc_09 through doc_12 already exist in the data
# ─────────────────────────────────────────────────────────────────
NEW_PRACTITIONERS = [
    # Ayurveda (5)
    {
        "id": "doc_13",
        "name": "Vaidya R. Tripathi",
        "system": "ayurveda",
        "registry": "NCISM",
        "verified": True,
        "centre": "Institute of Post Graduate Teaching and Research in Ayurveda, Jamnagar"
    },
    {
        "id": "doc_14",
        "name": "Vaidya A. Pandey",
        "system": "ayurveda",
        "registry": "NCISM",
        "verified": True,
        "centre": "Patanjali Ayurved, Haridwar"
    },
    {
        "id": "doc_15",
        "name": "Vaidya L. Krishnan",
        "system": "ayurveda",
        "registry": "NCISM",
        "verified": True,
        "centre": "Kerala Ayurveda Ltd, Thrissur"
    },
    {
        "id": "doc_16",
        "name": "Vaidya G. Iyer",
        "system": "ayurveda",
        "registry": "NCISM",
        "verified": True,
        "centre": "Arya Vaidya Sala, Kottakkal, Kerala"
    },
    {
        "id": "doc_17",
        "name": "Vaidya B. Mishra",
        "system": "ayurveda",
        "registry": "NCISM",
        "verified": True,
        "centre": "All India Institute of Ayurveda, New Delhi"
    },
    # Homeopathy (5)
    {
        "id": "doc_18",
        "name": "Dr. P. Chakraborty (BHMS)",
        "system": "homeopathy",
        "registry": "NCH",
        "verified": True,
        "centre": "National Institute of Homoeopathy, Kolkata"
    },
    {
        "id": "doc_19",
        "name": "Dr. S. Malhotra (BHMS)",
        "system": "homeopathy",
        "registry": "NCH",
        "verified": True,
        "centre": "Nehru Homoeopathic Medical College, New Delhi"
    },
    {
        "id": "doc_20",
        "name": "Dr. A. Dhawale (BHMS)",
        "system": "homeopathy",
        "registry": "NCH",
        "verified": True,
        "centre": "Dr. M.L. Dhawale Memorial Homoeopathic Institute, Mumbai"
    },
    {
        "id": "doc_21",
        "name": "Dr. R. Saxena (BHMS)",
        "system": "homeopathy",
        "registry": "NCH",
        "verified": True,
        "centre": "Bakson Homoeopathic Medical College, Greater Noida"
    },
    {
        "id": "doc_22",
        "name": "Dr. K. Joshi (BHMS)",
        "system": "homeopathy",
        "registry": "NCH",
        "verified": True,
        "centre": "Government Homoeopathic Medical College, Bhopal"
    },
]

existing_prac_ids = {p["id"] for p in data["ayushPractitioners"]}
for prac in NEW_PRACTITIONERS:
    if prac["id"] not in existing_prac_ids:
        data["ayushPractitioners"].append(prac)

# ─────────────────────────────────────────────────────────────────
# 5. NEW AYUSH PROGRAMMES (prg_ayu_04 through prg_ayu_08 + prg_hom_03 through prg_hom_07)
# Note: prg_ayu_01-03 and prg_hom_01-02 already exist
# ─────────────────────────────────────────────────────────────────
NEW_AYUSH_PROGRAMS = [
    # Ayurveda programmes
    {
        "id": "prg_ayu_04",
        "treatmentId": "trt_04",
        "name": "Shirodhara stress relief, 5 days",
        "system": "ayurveda",
        "days": 5,
        "inclusions": [
            "Initial Vaidya consultation and prakriti assessment",
            "Daily warm herbal oil stream therapy (Shirodhara, 45 min per session)",
            "Scalp massage and nasya (nasal oleation)",
            "Herbal tea and dietary guidance during stay"
        ],
        "evidenceLabel": "Traditional practice (classical observational text)",
        "practitionerIds": ["doc_09", "doc_17"],
        "safetyNote": "Traditional relaxation practice. Avoid if you have active scalp wounds or uncontrolled hypertension. Consult your physician before travelling for this programme."
    },
    {
        "id": "prg_ayu_05",
        "treatmentId": "trt_04",
        "name": "Kativasti back pain therapy, 7 days",
        "system": "ayurveda",
        "days": 7,
        "inclusions": [
            "Lumbar region warm medicated oil pooling (Kativasti) daily",
            "Abhyanga (full body oil massage) on alternating days",
            "Vaidya assessment and herbal formulation for musculoskeletal support",
            "Lifestyle and postural guidance"
        ],
        "evidenceLabel": "Expert consensus (traditional use)",
        "practitionerIds": ["doc_13", "doc_16"],
        "safetyNote": "Traditional musculoskeletal therapy. Not a substitute for clinical evaluation of back pain. Consult your treating physician regarding disc or nerve involvement."
    },
    {
        "id": "prg_ayu_06",
        "treatmentId": "trt_04",
        "name": "Abhyanga rejuvenation, 3 days",
        "system": "ayurveda",
        "days": 3,
        "inclusions": [
            "Constitution-specific warm medicated oil selection by Vaidya",
            "Full-body Abhyanga massage (60 min per session, daily)",
            "Steam therapy (Swedana) following each session",
            "Herbal rasayana supplement and diet plan"
        ],
        "evidenceLabel": "Traditional practice (classical observational text)",
        "practitionerIds": ["doc_15", "doc_17"],
        "safetyNote": "Introductory Ayurvedic rejuvenation. Suitable for most healthy adults. Disclose all medications to the Vaidya prior to commencement."
    },
    {
        "id": "prg_ayu_07",
        "treatmentId": "trt_04",
        "name": "Navarakizhi musculoskeletal therapy, 10 days",
        "system": "ayurveda",
        "days": 10,
        "inclusions": [
            "Medicated milk-rice bolus fomentation (Navarakizhi) daily",
            "Pre-procedure Abhyanga body oil application",
            "Vaidya-supervised constitutional assessment and herbal decoction",
            "Supervised satvik diet and lifestyle regimen throughout the programme"
        ],
        "evidenceLabel": "Emerging evidence (small RCTs)",
        "practitionerIds": ["doc_08", "doc_16"],
        "safetyNote": "Traditional neuro-musculoskeletal therapy. Not indicated for active infections or febrile illness. Obtain primary physician clearance before commencing."
    },
    {
        "id": "prg_ayu_08",
        "treatmentId": "trt_04",
        "name": "Netratarpana eye treatment, 5 days",
        "system": "ayurveda",
        "days": 5,
        "inclusions": [
            "Vaidya ophthalmic assessment and prakriti evaluation",
            "Daily Netratarpana (medicated ghee eye bath, 20 min)",
            "Nasya and head massage to complement eye therapy",
            "Dietary guidelines to support eye health during programme"
        ],
        "evidenceLabel": "Traditional practice (classical observational text)",
        "practitionerIds": ["doc_14", "doc_15"],
        "safetyNote": "Traditional ophthalmic wellness practice. Not a treatment for diagnosed eye diseases. Consult an ophthalmologist before enrolment if you have an existing eye condition."
    },
    # Homeopathy programmes
    {
        "id": "prg_hom_03",
        "treatmentId": "trt_05",
        "name": "Constitutional homoeopathy for chronic conditions, 21 days",
        "system": "homeopathy",
        "days": 21,
        "inclusions": [
            "Comprehensive constitutional case-taking (initial 90-min session)",
            "Individualised remedy selection using classical repertorisation",
            "Three follow-up consultations over 21 days",
            "Written case summary and long-term management guidance"
        ],
        "evidenceLabel": "Observational practice (no evidence cited)",
        "practitionerIds": ["doc_18", "doc_19"],
        "safetyNote": "Homoeopathic consultation service. Do not discontinue prescribed conventional medications without advice from your treating physician."
    },
    {
        "id": "prg_hom_04",
        "treatmentId": "trt_05",
        "name": "Homoeopathic detox programme, 10 days",
        "system": "homeopathy",
        "days": 10,
        "inclusions": [
            "Initial constitutional consultation and lifestyle review",
            "Individualised detox homoeopathic remedy protocol",
            "Two follow-up reviews (day 5 and day 10)",
            "Dietary and hydration guidance sheet"
        ],
        "evidenceLabel": "Observational practice (no evidence cited)",
        "practitionerIds": ["doc_20", "doc_21"],
        "safetyNote": "Wellness consultation service. The term 'detox' is used in a traditional homoeopathic context and does not imply clinical detoxification. Consult your physician regarding any prescribed medications."
    },
    {
        "id": "prg_hom_05",
        "treatmentId": "trt_05",
        "name": "Paediatric homoeopathy consultation, 5 days",
        "system": "homeopathy",
        "days": 5,
        "inclusions": [
            "Child-specific constitutional case-taking with parent/guardian",
            "Individualised paediatric remedy selection",
            "Single follow-up review and written management plan"
        ],
        "evidenceLabel": "Observational practice (no evidence cited)",
        "practitionerIds": ["doc_11", "doc_22"],
        "safetyNote": "Consultation service for children. Always keep the child's paediatrician informed. Do not substitute for emergency or acute paediatric care."
    },
    {
        "id": "prg_hom_06",
        "treatmentId": "trt_05",
        "name": "Homoeopathic allergy treatment, 14 days",
        "system": "homeopathy",
        "days": 14,
        "inclusions": [
            "Detailed allergy history and constitutional assessment",
            "Individualised anti-allergic remedy protocol (classical homoeopathy)",
            "Two structured follow-up consultations",
            "Lifestyle and trigger-avoidance guidance booklet"
        ],
        "evidenceLabel": "RCT-supported (limited sample)",
        "practitionerIds": ["doc_12", "doc_18"],
        "safetyNote": "Homoeopathic allergy consultation. Do not use as a substitute for prescribed anaphylaxis auto-injectors or antihistamines during acute allergic episodes."
    },
    {
        "id": "prg_hom_07",
        "treatmentId": "trt_05",
        "name": "Sports injury homoeopathic protocol, 7 days",
        "system": "homeopathy",
        "days": 7,
        "inclusions": [
            "Sports injury case history and constitutional intake",
            "Targeted trauma and sports-injury homoeopathic remedy selection",
            "One follow-up review at day 7",
            "Rehabilitation and return-to-sport lifestyle guidance"
        ],
        "evidenceLabel": "Emerging evidence (small RCTs)",
        "practitionerIds": ["doc_19", "doc_21"],
        "safetyNote": "Homoeopathic sports medicine consultation. Serious orthopaedic injuries must be evaluated by a sports physician or orthopaedic surgeon prior to or alongside this programme."
    },
]

existing_prg_ids = {p["id"] for p in data["ayushPrograms"]}
for prg in NEW_AYUSH_PROGRAMS:
    if prg["id"] not in existing_prg_ids:
        data["ayushPrograms"].append(prg)

# ─────────────────────────────────────────────────────────────────
# 6. NEW ALLOPATHY DOCTORS (doc_23 through doc_26)
# Note: doc_19–doc_22 are taken by the AYUSH practitioners above;
# using doc_23–doc_26 for allopathy to avoid conflicts.
# ─────────────────────────────────────────────────────────────────
NEW_DOCTORS = [
    {
        "id": "doc_23",
        "name": "Dr. T. Rao",
        "specialty": "Oncology",
        "hospitalId": "fac_14",
        "languages": ["English", "Hindi", "Marathi"],
        "experienceYears": 24,
        "verified": True,
        "registryName": "National Medical Commission (NMC SIM-0023)",
        "verificationLevel": "L4 (institution-attested)"
    },
    {
        "id": "doc_24",
        "name": "Dr. K. Verma",
        "specialty": "Spine surgery",
        "hospitalId": "fac_20",
        "languages": ["English", "Hindi"],
        "experienceYears": 18,
        "verified": True,
        "registryName": "National Medical Commission (NMC SIM-0024)",
        "verificationLevel": "L3 (board-certified)"
    },
    {
        "id": "doc_25",
        "name": "Dr. H. Reddy",
        "specialty": "Cardiology",
        "hospitalId": "fac_18",
        "languages": ["English", "Telugu", "Hindi"],
        "experienceYears": 20,
        "verified": True,
        "registryName": "National Medical Commission (NMC SIM-0025)",
        "verificationLevel": "L4 (institution-attested)"
    },
    {
        "id": "doc_26",
        "name": "Dr. P. Kulkarni",
        "specialty": "Orthopaedics",
        "hospitalId": "fac_17",
        "languages": ["English", "Marathi", "Hindi"],
        "experienceYears": 15,
        "verified": True,
        "registryName": "National Medical Commission (NMC SIM-0026)",
        "verificationLevel": "L3 (board-certified)"
    },
]

existing_doc_ids = {d["id"] for d in data["doctors"]}
for doc in NEW_DOCTORS:
    if doc["id"] not in existing_doc_ids:
        data["doctors"].append(doc)

# ─────────────────────────────────────────────────────────────────
# Write back
# ─────────────────────────────────────────────────────────────────
with open(DATA_PATH, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

print("Done. Summary:")
print(f"  hospitals:          {len(data['hospitals'])}")
print(f"  doctors:            {len(data['doctors'])}")
print(f"  treatments:         {len(data['treatments'])}")
print(f"  packages:           {len(data['packages'])}")
print(f"  ayushPrograms:      {len(data['ayushPrograms'])}")
print(f"  ayushPractitioners: {len(data['ayushPractitioners'])}")
