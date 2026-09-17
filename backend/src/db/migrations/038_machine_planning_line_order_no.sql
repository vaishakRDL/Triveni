-- The "Order No" column added to the Production Plan Excel template in migration 037 is a
-- per-line-item value typed by the uploader, NOT the system-generated production_order.order_no
-- (that one is still auto-assigned once per import batch in poExcelImport.service.js#confirmImport
-- and is left untouched by this migration). Store it on each machine_planning row so the Machine
-- Planning screen can display the line item's own Order No instead of repeating the parent order's
-- auto-generated number on every row.
ALTER TABLE machine_planning
  ADD COLUMN source_order_no VARCHAR(50) NULL COMMENT 'Order No exactly as typed on this row in the uploaded Excel file - independent of production_order.order_no' AFTER lot_no;

-- Now that it's actually displayed per line item, it should always be filled in.
UPDATE excel_column_mappings SET is_required = 1 WHERE template_code = 'PRODUCTION_PLAN' AND field_key = 'order_no';
