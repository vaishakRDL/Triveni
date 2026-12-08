-- Coil Wt is recorded in kg (operator Coil Info and the coil lookup API both supply kg), and
-- Produced Weight / planned Qty are kg too - the "(T)" on saved report layouts was wrong. Fixes the
-- label inside every stored layout_json (the seeded defaults from migration 047, and any template
-- an admin built from them); the builder's own field list is fixed in qualityReportFields.js.
UPDATE quality_report_templates
SET layout_json = REPLACE(layout_json, '"Coil Wt (T)"', '"Coil Wt (kg)"')
WHERE layout_json LIKE '%Coil Wt (T)%';
