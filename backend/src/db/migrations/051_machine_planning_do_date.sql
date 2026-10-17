-- Fixes a wrong assumption from migration 049: a row's own "DO DATE" column is NOT the date it
-- should be scheduled on - the real schedule date is the one in the sheet's own section title
-- ("PROCESS PLAN MACHINE WISE DAY SHIFT AS ON 12.08.26"), applied to every row in that section.
-- DO DATE is kept, just as its own column rather than driving machine_planning.schedule_date -
-- see poExcelImport.service.js, updated alongside this migration.
ALTER TABLE machine_planning
  ADD COLUMN do_date DATE NULL COMMENT 'The row''s own DO DATE from the Excel import, if present - informational only, not used for scheduling (schedule_date comes from the sheet section''s own date instead)' AFTER schedule_date;

-- field_key renamed to match: it was never really "the" schedule date, it's DO DATE.
UPDATE excel_column_mappings SET field_key = 'do_date' WHERE template_code = 'PRODUCTION_PLAN' AND field_key = 'schedule_date';
