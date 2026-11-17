-- Migration 053 created its tables without an explicit COLLATE, so this server picked
-- utf8mb4_uca1400_ai_ci as the default for utf8mb4 instead of the utf8mb4_general_ci every other
-- table in this database uses (confirmed: information_schema.SCHEMATA's own default collation
-- for this database IS utf8mb4_general_ci). This broke a straightforward UNION ALL between
-- quality_inspections and quality_observations (the Quality Dashboard's recent-activity query)
-- with "Illegal mix of collations". Brings all three new tables back in line.
ALTER TABLE quality_observation_no_sequences CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE quality_observations CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE quality_observation_status_history CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
