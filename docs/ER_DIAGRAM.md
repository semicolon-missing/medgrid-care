# MedGrid entity–relationship diagram

One SQLite database of **18 entities** (report §2.8.3, Table 2.5), defined in `server/db.ts`. Foreign keys are
enforced (`PRAGMA foreign_keys = ON`). A rendered image is in `docs/er-diagram.png`.

```mermaid
erDiagram
    %% ── Trust ─────────────────────────────────────────────
    DATA_SOURCES {
        text id PK
        text name
        text kind "registry | provider | partner | government"
        text url
    }
    VERIFICATION_LEVELS {
        int level PK "0..4 (L0-L4)"
        text code
        text label
        text description
    }
    EVIDENCE_LABELS {
        text id PK
        text label
        int rank
        text description
    }

    %% ── Providers ─────────────────────────────────────────
    FACILITIES {
        text id PK
        text kind "hospital | ayush_centre"
        text name
        text city
        text accreditation
        real reliability "0..1, R(h)"
        text source_id FK
        text recorded_at
    }
    CAPACITY_UPDATES {
        int id PK
        text facility_id FK
        text band "high | medium | low | full"
        text channel "whatsapp"
        text source_id FK
        text recorded_at
    }
    DOCTORS {
        text id PK
        text name
        text specialty
        text facility_id FK
        int verification_level FK
        text source_id FK
        text recorded_at
    }
    AYUSH_PRACTITIONERS {
        text id PK
        text name
        text system
        text registry
        int verification_level FK
        text facility_id FK
        text source_id FK
    }
    TREATMENTS {
        text id PK
        text name
        text system "allopathy | 6 AYUSH systems"
        text required_records "JSON list"
        text source_id FK
    }
    PACKAGES {
        text id PK
        text treatment_id FK
        text facility_id FK
        real price_usd
        int is_assumption "CHECK = 1"
        text inclusions "JSON"
        text exclusions "JSON"
        text source_id FK
    }
    AYUSH_PROGRAMS {
        text id PK
        text treatment_id FK
        text evidence_label_id FK
        text practitioner_ids "JSON list"
        real price_usd
        text safety_note
        text source_id FK
    }
    TRAVEL_GUIDANCE {
        text id PK
        text category "visa | stay | transfer"
        text title
        int is_ayush
        text source_id FK
    }

    %% ── Cases ─────────────────────────────────────────────
    PATIENTS {
        text id PK
        text email UK
        text name
        text password_hash "PBKDF2"
        text language
    }
    ENQUIRIES {
        text reference PK "MG-XXXXXX"
        text patient_id FK "nullable"
        text treatment_id FK
        text facility_id FK "matched provider"
        text language
        text status "state machine"
        text decision "rules trace (JSON)"
        text quote "quote letter (JSON)"
        real final_bill_usd
        real variance_pct "Eq. 3.1"
    }
    PATIENT_RECORDS {
        int id PK
        text enquiry_reference FK
        text record_name
        text status "provided | missing"
        text shared_with_facility_id FK
        text shared_at
    }
    SYNOPSES {
        text id PK
        text enquiry_reference FK
        text facility_id FK
        text content "JSON"
        text shared_at
    }

    %% ── Consent and audit ─────────────────────────────────
    CONSENTS {
        int id PK
        text enquiry_reference FK
        text statement
        int granted
        text granted_at
    }
    AUDIT_LOG {
        int id PK
        text at
        text actor
        text actor_role
        text action
        text entity_id "any record"
        text details
    }

    %% ── Configuration ─────────────────────────────────────
    SYSTEM_CONFIG {
        text key PK
        text value "JSON, incl. scoring weights"
    }

    %% ── Relationships ─────────────────────────────────────
    FACILITIES ||--o{ CAPACITY_UPDATES : "reports"
    FACILITIES ||--o{ DOCTORS : "employs"
    FACILITIES ||--o{ AYUSH_PRACTITIONERS : "hosts"
    FACILITIES ||--o{ PACKAGES : "offers"
    TREATMENTS ||--o{ PACKAGES : "priced as"
    TREATMENTS ||--o{ AYUSH_PROGRAMS : "delivered as"
    AYUSH_PRACTITIONERS }o..o{ AYUSH_PROGRAMS : "runs (JSON ids)"

    VERIFICATION_LEVELS ||--o{ DOCTORS : "grades"
    VERIFICATION_LEVELS ||--o{ AYUSH_PRACTITIONERS : "grades"
    EVIDENCE_LABELS ||--o{ AYUSH_PROGRAMS : "labels"
    DATA_SOURCES ||--o{ FACILITIES : "source of"
    DATA_SOURCES ||--o{ DOCTORS : "source of"
    DATA_SOURCES ||--o{ PACKAGES : "source of"
    DATA_SOURCES ||--o{ TREATMENTS : "source of"

    PATIENTS |o--o{ ENQUIRIES : "submits"
    TREATMENTS ||--o{ ENQUIRIES : "requested in"
    FACILITIES |o--o{ ENQUIRIES : "matched to"
    ENQUIRIES ||--|{ CONSENTS : "requires"
    ENQUIRIES ||--|{ PATIENT_RECORDS : "lists"
    FACILITIES |o--o{ PATIENT_RECORDS : "receives share"
    ENQUIRIES ||--o{ SYNOPSES : "summarised by"
    FACILITIES ||--o{ SYNOPSES : "receives"
    ENQUIRIES ||..o{ AUDIT_LOG : "logged in (entity_id)"
```

Every provider table (facilities, capacity updates, doctors, AYUSH practitioners, treatments, packages, AYUSH
programmes, travel guidance) has a `source_id` foreign key to `data_sources` plus a `recorded_at` time. The
diagram draws four of these links to stay readable.

## Keys and constraints

| Entity | Primary key | Foreign keys | Notable constraints |
|---|---|---|---|
| system_config | key | — | Holds the Eq. 2.1 weights |
| data_sources | id | — | kind ∈ registry, provider, partner, government |
| verification_levels | level | — | level 0–4 |
| evidence_labels | id | — | — |
| facilities | id | source_id | kind ∈ hospital, ayush_centre; reliability 0–1 |
| capacity_updates | id | facility_id (cascade), source_id | band ∈ high, medium, low, full |
| doctors | id | facility_id, verification_level, source_id | — |
| ayush_practitioners | id | facility_id, verification_level, source_id | system ∈ 6 AYUSH systems |
| treatments | id | source_id | system ∈ allopathy + 6 AYUSH systems |
| packages | id | treatment_id, facility_id, source_id | price > 0; is_assumption = 1 |
| ayush_programs | id | treatment_id, evidence_label_id, source_id | price > 0; is_assumption = 1 |
| travel_guidance | id | source_id | category ∈ visa, stay, transfer |
| patients | id | — | email unique |
| enquiries | reference | patient_id (set null), treatment_id, facility_id | status limited to the six workflow states |
| patient_records | id | enquiry_reference (cascade), shared_with_facility_id | unique (enquiry, record name) |
| synopses | id | enquiry_reference (cascade), facility_id | — |
| consents | id | enquiry_reference (cascade) | granted ∈ 0, 1 |
| audit_log | id | — (entity_id refers to any record) | append-only by design |

Deleting an enquiry cascades to its records, consents and synopses (checked by test T12). An orphan package or a
price without `is_assumption = 1` is rejected by the database.
