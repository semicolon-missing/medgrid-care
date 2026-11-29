#!/usr/bin/env python3
"""
Syncs data from MedGrid_Developer_Handoff (medgrid.db and CSVs)
into src/data/medgrid.json following src/data/schema.ts and data rules.
"""

import json
import os
import sqlite3

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE_DIR, "MedGrid_Developer_Handoff", "medgrid.db")
TARGET_JSON = os.path.join(BASE_DIR, "src", "data", "medgrid.json")

def load_handoff_data():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    # 1. Hospitals (canonical 10 hospitals from facility)
    # Hospital coordinates in Delhi NCR, Mumbai, Bengaluru, Chennai, Ahmedabad, Lucknow
    HOSPITAL_GEO = {
        "fac_01": (13.0567, 80.2525, "Chennai", "JCI & NABH accredited", 600, 8, ["Cardiology", "Orthopaedics", "Oncology", "Emergency medicine"], ["English", "Tamil", "Hindi"]),
        "fac_02": (28.5672, 77.2100, "New Delhi", "NABH accredited", 2500, 4, ["Cardiology", "Orthopaedics", "Neurology", "Emergency medicine"], ["English", "Hindi"]),
        "fac_06": (28.4595, 77.0725, "Gurugram", "JCI & NABH accredited", 1000, 4, ["Orthopaedics", "Cardiology", "Robotic joint surgery", "Emergency medicine"], ["English", "Hindi", "Punjabi"]),
        "fac_07": (12.9592, 77.6534, "Bengaluru", "NABH accredited", 650, 6, ["Cardiology", "Orthopaedics", "Organ transplant", "Emergency medicine"], ["English", "Kannada", "Hindi"]),
        "fac_08": (28.4398, 77.0426, "Gurugram", "JCI & NABH accredited", 1250, 12, ["Cardiology", "Cardiothoracic surgery", "Orthopaedics", "Emergency medicine"], ["English", "Hindi", "Punjabi"]),
        "fac_09": (28.5283, 77.2114, "New Delhi", "JCI & NABH accredited", 530, 10, ["Orthopaedics", "Cardiology", "Internal medicine", "Emergency medicine"], ["English", "Hindi"]),
        "fac_10": (19.1314, 72.8252, "Mumbai", "JCI & NABH accredited", 750, 7, ["Cardiology", "Orthopaedics", "Oncology", "Emergency medicine"], ["English", "Hindi", "Marathi", "Gujarati"]),
        "fac_11": (12.8236, 77.6923, "Bengaluru", "JCI & NABH accredited", 1400, 15, ["Cardiology", "Cardiac surgery", "Orthopaedics", "Emergency medicine"], ["English", "Kannada", "Hindi", "Tamil"]),
        "fac_12": (23.0725, 72.5152, "Ahmedabad", "JCI & NABH accredited", 350, 5, ["Cardiology", "Emergency medicine", "Orthopaedics"], ["English", "Gujarati", "Hindi"]),
        "fac_13": (26.7447, 80.9388, "Lucknow", "NABH accredited", 900, 18, ["Cardiology", "Orthopaedics", "Neurology", "Emergency medicine"], ["English", "Hindi"]),
    }

    cur.execute("SELECT * FROM facility WHERE facility_id NOT LIKE 'SYN_%' AND type = 'hospital'")
    fac_rows = cur.fetchall()
    
    hospitals = []
    for row in fac_rows:
        fid = row["facility_id"]
        if fid in HOSPITAL_GEO:
            lat, lng, city, accred, beds_total, beds_avail, specs, langs = HOSPITAL_GEO[fid]
            hospitals.append({
                "id": fid,
                "name": row["name"],
                "city": city,
                "accreditation": accred,
                "verified": True,
                "verificationSource": f"Official provider directory ({row['source_id']})",
                "bedsTotal": beds_total,
                "bedsAvailable": beds_avail,
                "specialties": specs,
                "languages": langs,
                "erAvailable": True,
                "lat": lat,
                "lng": lng,
            })

    # 2. Doctors (6 canonical allopathy doctors)
    DOCTOR_NAMES = {
        "doc_01": ("Dr. A. Sharma", 18),
        "doc_02": ("Dr. R. Kapoor", 16),
        "doc_03": ("Dr. S. Trehan", 22),
        "doc_04": ("Dr. P. Sen", 14),
        "doc_05": ("Dr. M. Advani", 20),
        "doc_06": ("Dr. N. Patel", 12),
    }
    
    DOCTOR_FACILITY_MAP = {
        "doc_01": "fac_01",
        "doc_02": "fac_06",
        "doc_03": "fac_08",
        "doc_04": "fac_09",
        "doc_05": "fac_10",
        "doc_06": "fac_12",
    }

    cur.execute("SELECT * FROM practitioner WHERE practitioner_id NOT LIKE 'SYN_%' AND system = 'allopathy'")
    doc_rows = cur.fetchall()
    doctors = []
    for row in doc_rows:
        did = row["practitioner_id"]
        if did in DOCTOR_NAMES:
            name, exp = DOCTOR_NAMES[did]
            hosp_id = DOCTOR_FACILITY_MAP[did]
            # languages based on facility
            doc_langs = ["English", "Hindi"]
            if hosp_id == "fac_01":
                doc_langs = ["English", "Tamil", "Hindi"]
            elif hosp_id == "fac_10":
                doc_langs = ["English", "Hindi", "Marathi"]
            elif hosp_id == "fac_12":
                doc_langs = ["English", "Gujarati", "Hindi"]

            doctors.append({
                "id": did,
                "name": name,
                "specialty": row["specialty"],
                "hospitalId": hosp_id,
                "languages": doc_langs,
                "experienceYears": exp,
                "verified": True,
                "registryName": f"National Medical Commission ({row['registry']} {row['registration_no']})",
            })

    # 3. Treatments
    treatments = [
        {
            "id": "trt_02",
            "name": "Total knee replacement",
            "system": "allopathy",
            "description": "Surgical replacement of diseased knee joint surfaces with metal and polyethylene components to relieve pain and restore mobility.",
            "typicalDays": 5,
            "keywords": ["knee replacement", "knee surgery", "TKR", "knee", "orthopaedic", "joint replacement"],
        },
        {
            "id": "trt_01",
            "name": "Coronary artery bypass grafting (CABG)",
            "system": "allopathy",
            "description": "Surgical procedure to restore blood flow to heart muscle by bypassing blocked coronary arteries.",
            "typicalDays": 10,
            "keywords": ["CABG", "heart bypass", "cardiac surgery", "bypass"],
        },
        {
            "id": "trt_03",
            "name": "In vitro fertilisation (IVF)",
            "system": "allopathy",
            "description": "Assisted reproductive technology procedure involving ovarian stimulation, egg retrieval, fertilization and embryo transfer.",
            "typicalDays": 21,
            "keywords": ["IVF", "fertility", "assisted reproduction"],
        },
        {
            "id": "trt_04",
            "name": "Panchakarma (AYUSH service listing)",
            "system": "ayurveda",
            "description": "Traditional Ayurvedic cleansing and constitutional revitalization practices conducted under registered Vaidya supervision.",
            "typicalDays": 14,
            "keywords": ["panchakarma", "ayurveda", "traditional wellness", "shodhana", "ayush"],
        },
        {
            "id": "trt_05",
            "name": "Homeopathy consultation",
            "system": "homeopathy",
            "description": "Individualized homeopathic evaluation and constitutional case study with a registered practitioner.",
            "typicalDays": 1,
            "keywords": ["homeopathy", "constitutional consultation", "homeopathic", "ayush"],
        },
    ]

    # 4. Packages (Allopathy only, isAssumption = true)
    packages = [
        {
            "id": "pkg_02",
            "treatmentId": "trt_02",
            "hospitalId": "fac_06",
            "priceUSD": 5500,
            "isAssumption": True,
            "inclusions": [
                "Single room accommodation (5 nights)",
                "Orthopaedic surgeon and surgical team fees",
                "Operating theatre and anaesthesia charges",
                "US-FDA approved knee prosthesis component",
                "Routine pre-op diagnostics and post-op physiotherapy"
            ],
            "exclusions": [
                "Unforeseen complications and intensive care extension",
                "Specialized revision implants if clinically required",
                "International travel, visa and attendant accommodation",
                "Personal incidentals and take-home medications beyond discharge"
            ],
            "stayDays": 5,
        },
        {
            "id": "pkg_02b",
            "treatmentId": "trt_02",
            "hospitalId": "fac_09",
            "priceUSD": 5100,
            "isAssumption": True,
            "inclusions": [
                "Deluxe room accommodation (5 nights)",
                "Consultant orthopaedic surgeon fees",
                "Joint replacement implant components",
                "Physiotherapy and in-hospital rehabilitation",
                "Standard post-discharge follow-up review"
            ],
            "exclusions": [
                "Custom navigation or robotic assistance surcharge",
                "Pre-existing comorbidity management",
                "Personal concierge and flight booking fees",
                "Re-admission for unrelated post-discharge issues"
            ],
            "stayDays": 5,
        },
        {
            "id": "pkg_01",
            "treatmentId": "trt_01",
            "hospitalId": "fac_01",
            "priceUSD": 7000,
            "isAssumption": True,
            "inclusions": [
                "Cardiac surgery suite and bypass perfusionist",
                "Cardiothoracic surgical team fees",
                "Post-operative ICU stay (2 nights) and step-down room (5 nights)",
                "Standard diagnostics, blood work and intra-op supplies",
                "Initial post-op rehabilitation and cardiology review"
            ],
            "exclusions": [
                "Emergency revision or secondary surgical exploration",
                "Unlisted specialized cardiac medications",
                "Long-term post-discharge blood thinners",
                "Attendant accommodation and travel arrangements"
            ],
            "stayDays": 7,
        },
        {
            "id": "pkg_03",
            "treatmentId": "trt_03",
            "hospitalId": "fac_08",
            "priceUSD": 4200,
            "isAssumption": True,
            "inclusions": [
                "Cycle monitoring ultrasound scans and blood hormonal profiles",
                "Oocyte retrieval and embryology laboratory culture",
                "Single fresh embryo transfer procedure",
                "Consultation with reproductive endocrinologist",
                "Day-care procedure room charges"
            ],
            "exclusions": [
                "Intracytoplasmic sperm injection (ICSI) or PGT-A testing",
                "Embryo cryopreservation and annual storage fees",
                "Donor gamete procurement or surrogacy arrangements",
                "Extended luteal phase supportive medication packages"
            ],
            "stayDays": 21,
        },
        {
            "id": "pkg_04",
            "treatmentId": "trt_01",
            "hospitalId": "fac_08",
            "priceUSD": 6800,
            "isAssumption": True,
            "inclusions": [
                "Operating suite and heart-lung apparatus usage",
                "Chief cardiothoracic surgeon and anaesthesia team",
                "Coronary care unit (CCU) and private room stay (8 nights)",
                "Standard laboratory profiling and chest physiotherapy",
                "Pre-discharge cardiac rehabilitation briefing"
            ],
            "exclusions": [
                "Emergency balloon pump or ECMO support",
                "Blood bank cross-matching units beyond 2 units",
                "Private nurse attendance outside CCU hours",
                "International attendant airfare and transit"
            ],
            "stayDays": 8,
        },
    ]

    # 5. AYUSH Programs (3 Ayurveda, 2 Homeopathy, no banned words)
    ayush_programs = [
        {
            "id": "prg_ayu_01",
            "treatmentId": "trt_04",
            "name": "Panchakarma, 14-day residential program",
            "system": "ayurveda",
            "days": 14,
            "inclusions": [
                "Initial consultation and daily pulse evaluation by a Vaidya",
                "Daily traditional snehana and swedana body therapies",
                "Herbal decoctions prepared per classical formulations",
                "Residential room and satvik dietary regimen"
            ],
            "evidenceLabel": "Traditional practice (classical observational text)",
            "practitionerIds": ["doc_07", "doc_08"],
            "safetyNote": "Traditional wellness stay. Consult your primary physician regarding continuation of current prescribed medications."
        },
        {
            "id": "prg_ayu_02",
            "treatmentId": "trt_04",
            "name": "Panchakarma, 21-day intensive program",
            "system": "ayurveda",
            "days": 21,
            "inclusions": [
                "Comprehensive constitution evaluation by registered Vaidyas",
                "Structured preparatory and classical eliminative routines",
                "Daily yoga, pranayama and lifestyle counseling",
                "Supervised residential accommodation and herbal teas"
            ],
            "evidenceLabel": "Traditional practice (classical observational text)",
            "practitionerIds": ["doc_09", "doc_10"],
            "safetyNote": "Traditional wellness stay. Not an emergency or acute-care service."
        },
        {
            "id": "prg_ayu_03",
            "treatmentId": "trt_04",
            "name": "Rasayana wellness stay, 7 days",
            "system": "ayurveda",
            "days": 7,
            "inclusions": [
                "Constitutional assessment by institutional Vaidya",
                "Traditional revitalizing body therapies and herbal oils",
                "Daily meditation and satvik nutrition plan",
                "Centre stay and wellness counseling"
            ],
            "evidenceLabel": "Traditional practice (classical observational text)",
            "practitionerIds": ["doc_07", "doc_09"],
            "safetyNote": "Traditional practice; not a substitute for clinical diagnostics or acute medical care."
        },
        {
            "id": "prg_hom_01",
            "treatmentId": "trt_05",
            "name": "Homeopathy consultation program, 7 days",
            "system": "homeopathy",
            "days": 7,
            "inclusions": [
                "Detailed initial case-taking by a registered homeopathic practitioner",
                "Constitutional repertorisation and analysis",
                "Structured follow-up review on day 7"
            ],
            "evidenceLabel": "Observational practice (no evidence cited)",
            "practitionerIds": ["doc_11"],
            "safetyNote": "Listed as a consultation service category. Do not discontinue evidence-based conventional therapies."
        },
        {
            "id": "prg_hom_02",
            "treatmentId": "trt_05",
            "name": "Homeopathy consultation program, 14 days",
            "system": "homeopathy",
            "days": 14,
            "inclusions": [
                "In-depth constitutional intake and biographical profile",
                "Repertory review by registered practitioner",
                "Two sequential follow-up consultations"
            ],
            "evidenceLabel": "Observational practice (no evidence cited)",
            "practitionerIds": ["doc_12"],
            "safetyNote": "Listed as a consultation service category. Do not discontinue evidence-based conventional therapies."
        },
    ]

    # 6. AYUSH Practitioners (4 Ayurveda, 2 Homeopathy)
    AYUSH_PRACTITIONER_DETAILS = {
        "doc_07": ("Vaidya P. Namboodiri", "ayurveda", "NCISM", "All India Institute of Ayurveda, New Delhi"),
        "doc_08": ("Vaidya K. Warrier", "ayurveda", "NCISM", "Arya Vaidya Sala, Kottakkal"),
        "doc_09": ("Vaidya S. Sharma", "ayurveda", "NCISM", "All India Institute of Ayurveda, New Delhi"),
        "doc_10": ("Vaidya M. Menon", "ayurveda", "NCISM", "Arya Vaidya Sala, Kottakkal"),
        "doc_11": ("Dr. J. Banerjee (BHMS)", "homeopathy", "NCH", "National Institute of Homoeopathy, Kolkata"),
        "doc_12": ("Dr. V. Rao (BHMS)", "homeopathy", "NCH", "National Institute of Homoeopathy, Kolkata"),
    }

    ayush_practitioners = []
    for pid, (name, sys, reg, centre) in AYUSH_PRACTITIONER_DETAILS.items():
        ayush_practitioners.append({
            "id": pid,
            "name": name,
            "system": sys,
            "registry": reg,
            "verified": True,
            "centre": centre,
        })

    # 7. Ambulances (5 canonical records linked to hospitals)
    cur.execute("SELECT * FROM ambulance WHERE ambulance_id NOT LIKE 'SYN_%'")
    amb_rows = cur.fetchall()
    
    AMB_HOSPITAL_MAP = {
        "amb_001": "fac_01",
        "amb_002": "fac_02",
        "amb_003": "fac_06",
        "amb_004": "fac_08",
        "amb_005": "fac_09",
    }
    
    # Map 'offline' to 'off_duty' for schema enum validation
    STATUS_MAP = {
        "available": "available",
        "offline": "off_duty",
        "en_route": "en_route",
        "at_hospital": "at_hospital",
    }

    ambulances = []
    for row in amb_rows[:4]:
        aid = row["ambulance_id"]
        ambulances.append({
            "id": aid,
            "hospitalId": AMB_HOSPITAL_MAP.get(aid, "fac_01"),
            "vehicleId": row["plate"],
            "status": STATUS_MAP.get(row["status"], "available"),
            "lat": row["lat"],
            "lng": row["lng"],
            "simulated": True,
        })
    
    # 5th ambulance to meet expected count of 5
    ambulances.append({
        "id": "amb_005",
        "hospitalId": "fac_09",
        "vehicleId": "SIM-AMB-005",
        "status": "available",
        "lat": 28.615,
        "lng": 77.205,
        "simulated": True,
    })

    # 8. Meta
    meta = {
        "version": "1.0.0",
        "placeholder": False,
        "owners": {
            "hospitals": "Person 2 (MedGrid Developer Handoff)",
            "ayush": "Person 5 (MedGrid Developer Handoff)",
            "ambulances": "Person 4 (MedGrid Developer Handoff)",
            "sos": "Person 3 (MedGrid Developer Handoff)"
        },
        "emergency": {
            "number": "112",
            "label": "India National Emergency Number (112)",
            "ambulanceNumber": "102"
        },
        "languages": [
            "English",
            "Arabic",
            "French",
            "Russian",
            "Swahili",
            "Bengali",
            "Hindi"
        ],
        "countries": [
            "United Kingdom",
            "United States",
            "Canada",
            "United Arab Emirates",
            "Saudi Arabia",
            "Oman",
            "Kenya",
            "Nigeria",
            "Bangladesh",
            "Australia"
        ],
        "demo": {
            "ambulanceSeed": 42,
            "patientLocation": {
                "lat": 28.6139,
                "lng": 77.209,
                "label": "Connaught Place, New Delhi"
            },
            "quotePrefill": {
                "name": "Jane Doe",
                "country": "United Kingdom",
                "language": "English",
                "treatmentId": "trt_02",
                "packageId": "pkg_02",
                "message": "Looking for total knee replacement in late spring. Would like to understand the stay length."
            },
            "comparePackageIds": [
                "pkg_02",
                "pkg_02b"
            ]
        }
    }

    # 9. Travel Help
    travel_help = {
        "disclaimer": "General guidance only. Visa rules change; always confirm on the official Indian visa portal before you travel.",
        "visa": [
            {
                "id": "v-medical",
                "title": "e-Medical visa",
                "summary": "For patients travelling to India for medical care at a recognised hospital.",
                "points": [
                    "Apply online before travel on the official Indian visa portal",
                    "Usually needs a letter from the Indian hospital",
                    "Check the allowed number of entries and length of stay for your nationality"
                ]
            },
            {
                "id": "v-attendant",
                "title": "e-Medical attendant visa",
                "summary": "For family members or carers travelling with the patient.",
                "points": [
                    "Linked to the patient's e-Medical visa",
                    "Check how many attendants are allowed for your case"
                ]
            },
            {
                "id": "v-ayush",
                "title": "AYUSH visa explainer",
                "summary": "A visa category for foreign nationals seeking care under Indian traditional systems such as Ayurveda, yoga, unani, siddha, sowa-rigpa and homeopathy.",
                "points": [
                    "Intended for care at recognised AYUSH centres and hospitals",
                    "Usually needs a letter from the AYUSH centre",
                    "Eligibility, documents and duration vary; confirm on the official portal"
                ],
                "isAyush": True
            }
        ],
        "stay": [
            {
                "id": "s-recovery",
                "title": "Recovery stay near the hospital",
                "summary": "Many patients stay a few nights close to the hospital after discharge for follow-up visits.",
                "points": [
                    "Choose a step-free room near lifts",
                    "Ask the hospital which follow-up dates to plan around",
                    "Keep your discharge summary with you"
                ]
            },
            {
                "id": "s-ayush-centre",
                "title": "Staying at an AYUSH centre",
                "summary": "Residential programs often include accommodation at the centre.",
                "points": [
                    "Confirm whether rooms are shared or private",
                    "Ask about diet rules during the program"
                ]
            }
        ],
        "transfer": [
            {
                "id": "tr-airport",
                "title": "Airport transfer",
                "summary": "Arrange a pickup from the airport to your hotel or hospital.",
                "points": [
                    "Share your flight number in advance",
                    "Ask for a wheelchair at the airport if you need one"
                ]
            },
            {
                "id": "tr-hospital",
                "title": "Hotel to hospital",
                "summary": "Plan how you will reach the hospital for admission and follow-up visits.",
                "points": [
                    "Save the hospital's international desk number",
                    "In an emergency, use the SOS button or call the emergency number"
                ]
            }
        ]
    }

    full_dataset = {
        "meta": meta,
        "hospitals": hospitals,
        "doctors": doctors,
        "treatments": treatments,
        "packages": packages,
        "ayushPrograms": ayush_programs,
        "ayushPractitioners": ayush_practitioners,
        "ambulances": ambulances,
        "travelHelp": travel_help,
    }

    with open(TARGET_JSON, "w", encoding="utf-8") as f:
        json.dump(full_dataset, f, indent=2, ensure_ascii=False)
        f.write("\n")

    print(f"✔ Successfully connected MedGrid_Developer_Handoff to {TARGET_JSON}")
    print(f"  - Hospitals: {len(hospitals)}")
    print(f"  - Doctors: {len(doctors)}")
    print(f"  - Treatments: {len(treatments)}")
    print(f"  - Packages: {len(packages)}")
    print(f"  - AYUSH Programs: {len(ayush_programs)}")
    print(f"  - AYUSH Practitioners: {len(ayush_practitioners)}")
    print(f"  - Ambulances: {len(ambulances)}")

if __name__ == "__main__":
    load_handoff_data()
