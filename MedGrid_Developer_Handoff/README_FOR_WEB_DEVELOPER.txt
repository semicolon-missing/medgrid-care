MEDGRID DATABASE - WEB DEVELOPER HANDOFF

Files
- medgrid.db: SQLite database; use for local development/prototype or inspect schema and relationships.
- MedGrid_Database.xlsx: workbook view of database tables and records for inspection.
- TABLE_INVENTORY.csv: table inventory.
- csv/: table-by-table CSV exports.
- VALIDATION_REPORT.txt: latest integrity/row-count report.

Integration notes
1. Do not put the .db file in public/static assets or let a browser download it as part of the website. The frontend must call a backend API; the backend owns database access.
2. SQLite is suitable for local development and a small single-server prototype. For a deployed multi-user production service, discuss migration to PostgreSQL (or the database supported by the existing stack) before implementation.
3. Before coding, review the schema, primary/foreign keys, field meanings, status/reference tables, and the actual PRD. Build API endpoints and validation around the agreed workflows rather than exposing arbitrary database queries.
4. The database has 55 tables and passed SQLite integrity_check with zero foreign-key violations at the time of validation. The report states 669 records, including 275 generated records (5 per table as reported by the generation process).
5. Generated records are synthetic, not verified real healthcare data. Do not present them as actual patients, clinicians, hospital capacity, availability, prices, or confirmed services. Verify provenance before using records in production.
6. This bundle is a database handoff, not a complete backend: it does not by itself provide authentication, authorization, API routes, secrets, hosting, backups, audit policies, or live provider integrations.
