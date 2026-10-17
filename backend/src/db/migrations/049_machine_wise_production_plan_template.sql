-- Switches the Production Order Excel import from a flat "one row = one order, one machine/
-- shift/date picked once for the whole batch" template to the planner's actual working format:
-- a "Process Plan Machine Wise" sheet grouped by machine, split into DAY SHIFT / NIGHT SHIFT
-- sections, with one row per priority slot (P1, P2, ...) and a per-row DO DATE - see
-- poExcelImport.service.js, rewritten alongside this migration to parse that structure.

-- The reference file names ~14 machines; only 5 existed (SLITTING-1/2, CTL-1/3, HR-3). An unknown
-- machine code still fails the whole upload (poExcelImport.service.js), so these have to exist
-- before any real file can import. Defaults (Available, no device/slave mapping) match what a
-- freshly-added machine looks like anywhere else in this app - machine_type/capacity/etc are left
-- for Machine Master to fill in.
INSERT INTO machines (machine_code, machine_name, machine_type, status, is_active) VALUES
  ('ROTARY', 'ROTARY', 'Unspecified', 'Available', 1),
  ('ROOFING', 'ROOFING', 'Unspecified', 'Available', 1),
  ('PURLINE', 'PURLINE', 'Unspecified', 'Available', 1),
  ('CTL-4', 'CTL-4', 'Unspecified', 'Available', 1),
  ('HR-2', 'HR-2', 'Unspecified', 'Available', 1),
  ('HR-5', 'HR-5', 'Unspecified', 'Available', 1),
  ('NEW NARROW CTL', 'NEW NARROW CTL', 'Unspecified', 'Available', 1),
  ('TMT', 'TMT', 'Unspecified', 'Available', 1),
  ('DECKING', 'DECKING', 'Unspecified', 'Available', 1)
ON DUPLICATE KEY UPDATE machine_code = machine_code;

-- The sheet's "Status" column (free text - RUNNING/URGENT/AFTER SLIT/NO COIL/...) is a planner's
-- note, not the same thing as production_status (that's machine-driven, set by Start/Stop/Resume,
-- and only ever one of NOT_STARTED/RUNNING/STOPPED/COMPLETED). Nothing to reuse - a new free-text
-- column is the only place for it.
ALTER TABLE machine_planning
  ADD COLUMN remarks VARCHAR(300) NULL COMMENT 'Free-text planner status/note from the import (e.g. RUNNING, URGENT, AFTER SLIT, NO COIL) - unrelated to production_status' AFTER operator_name;

-- Replace the PRODUCTION_PLAN column mapping wholesale - the new template's columns don't line up
-- with the old flat one closely enough for a few renames (machine_operator in particular combines
-- what used to be two separate columns into one cell the parser splits in code, and schedule_date
-- is now read per row instead of picked once on the upload screen).
DELETE FROM excel_column_mappings WHERE template_code = 'PRODUCTION_PLAN';

INSERT INTO excel_column_mappings (template_code, field_key, column_header, display_order, data_type, is_required) VALUES
  ('PRODUCTION_PLAN', 'machine_operator', 'MACHINE NAME',          1, 'string', 1),
  ('PRODUCTION_PLAN', 'priority',         'PRIORITY',              2, 'string', 1),
  ('PRODUCTION_PLAN', 'customer_name',    'NAME OF THE CUSTOMER',  3, 'string', 1),
  ('PRODUCTION_PLAN', 'item_code',        'ITEM',                  4, 'string', 1),
  ('PRODUCTION_PLAN', 'size',             'SIZE',                  5, 'string', 0),
  ('PRODUCTION_PLAN', 'quantity',         'PLAN QTY IN MT',        6, 'number', 1),
  ('PRODUCTION_PLAN', 'remarks',          'Status',                7, 'string', 0),
  ('PRODUCTION_PLAN', 'lot_no',           'LOT NO',                8, 'string', 0),
  ('PRODUCTION_PLAN', 'division',         'DIV',                   9, 'string', 0),
  ('PRODUCTION_PLAN', 'schedule_date',    'DO DATE',              10, 'date',   0);
