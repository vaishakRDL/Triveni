-- Quality reports: "Quantity Produced" becomes "Produced Sheets / Slits" (matching Machine
-- Planning), and Produced Weight (kg) - the new produced_weight field source in
-- qualityReportFields.js - is shown alongside it on the Last Piece / slitting report.
--
-- Also restores the two default templates (machine_id NULL) wherever they are missing. In the plant
-- database they were deleted directly in the DB on 2026-11-26 (no audit entry), which left every
-- PDF/Excel download failing with "No Quality Report template is configured". Insert-if-missing
-- only - an environment that still has its defaults keeps them untouched (apart from the label
-- changes below), and machine-specific templates are never touched.

-- 1. Rename the label inside every saved layout. layout_json is stored either as MariaDB's own
--    JSON_OBJECT rendering ("label": "x") or as the app's JSON.stringify ("label":"x"); the label
--    string itself is the same in both.
UPDATE quality_report_templates
SET layout_json = REPLACE(layout_json, '"Quantity Produced"', '"Produced Sheets / Slits"')
WHERE layout_json LIKE '%"Quantity Produced"%';

-- 2. Add Produced Weight right after Produced Sheets / Slits on Last Piece report layouts that
--    don't show it yet - one statement per storage format, each a no-op if the other format is used.
UPDATE quality_report_templates
SET layout_json = REPLACE(
  layout_json,
  '{"label": "Produced Sheets / Slits", "source": "quantity_produced"}',
  '{"label": "Produced Sheets / Slits", "source": "quantity_produced"}, {"label": "Produced Weight (kg)", "source": "produced_weight"}'
)
WHERE report_type = 'INSPECTION_REPORT' AND layout_json NOT LIKE '%produced_weight%';

UPDATE quality_report_templates
SET layout_json = REPLACE(
  layout_json,
  '{"label":"Produced Sheets / Slits","source":"quantity_produced"}',
  '{"label":"Produced Sheets / Slits","source":"quantity_produced"},{"label":"Produced Weight (kg)","source":"produced_weight"}'
)
WHERE report_type = 'INSPECTION_REPORT' AND layout_json NOT LIKE '%produced_weight%';

-- 3. Restore the default Last Piece / slitting report (migration 047's layout, with kg and the new
--    produced fields) if there is no default for INSPECTION_REPORT.
INSERT INTO quality_report_templates (machine_id, report_type, template_name, layout_json, is_active)
SELECT NULL, 'INSPECTION_REPORT', 'Default (Slitting Line)',
  JSON_OBJECT(
    'letterhead', JSON_OBJECT(
      'companyName', 'Triveni Enterprises',
      'tagline', 'Steel - Power - Services - Steel Service Centre',
      'certification', '(An ISO 9001:2015 Company)'
    ),
    'title', 'SLITTING LINE PRODUCTION CUM INSPECTION REPORT',
    'sections', JSON_ARRAY(
      JSON_OBJECT(
        'type', 'fieldGrid', 'title', 'Coil & Lot Information', 'columns', 3,
        'fields', JSON_ARRAY(
          JSON_OBJECT('label', 'Machine No.', 'source', 'machine_code'),
          JSON_OBJECT('label', 'Operator Name', 'source', 'operator_name'),
          JSON_OBJECT('label', 'Customer Name', 'source', 'customer_name'),
          JSON_OBJECT('label', 'Coil No.', 'source', 'coil_no'),
          JSON_OBJECT('label', 'Grade', 'source', 'grade'),
          JSON_OBJECT('label', 'Coil Size', 'source', 'coil_size'),
          JSON_OBJECT('label', 'Coil Wt (kg)', 'source', 'coil_wt'),
          JSON_OBJECT('label', 'Lot No.', 'source', 'lot_no'),
          JSON_OBJECT('label', 'Item Code', 'source', 'item_code'),
          JSON_OBJECT('label', 'Shift', 'source', 'shift_name'),
          JSON_OBJECT('label', 'Coil - Start Time', 'source', 'lot_start_time'),
          JSON_OBJECT('label', 'Coil - End Time', 'source', 'lot_end_time')
        )
      ),
      JSON_OBJECT('type', 'slitTable', 'title', 'Slit-wise Width & Weight'),
      JSON_OBJECT('type', 'thicknessGrid', 'title', 'Thickness (mm)'),
      JSON_OBJECT('type', 'highlightValue', 'label', 'Actual Width of Input Coil', 'source', 'input_width', 'unit', 'mm'),
      JSON_OBJECT(
        'type', 'visualChecks', 'title', 'Quality Checks',
        'checks', JSON_ARRAY('Rust', 'Waviness', 'Winding', 'Camber', 'Burr on Cut Edges')
      ),
      JSON_OBJECT('type', 'otherParameters', 'title', 'Other Parameters'),
      JSON_OBJECT(
        'type', 'fieldGrid', 'title', 'Inspection Decision', 'columns', 2,
        'fields', JSON_ARRAY(
          JSON_OBJECT('label', 'Status', 'source', 'status_label'),
          JSON_OBJECT('label', 'Produced Sheets / Slits', 'source', 'quantity_produced'),
          JSON_OBJECT('label', 'Produced Weight (kg)', 'source', 'produced_weight'),
          JSON_OBJECT('label', 'Quantity Accepted', 'source', 'quantity_accepted'),
          JSON_OBJECT('label', 'Quantity Rejected', 'source', 'quantity_rejected'),
          JSON_OBJECT('label', 'Rejection Reason', 'source', 'rejection_reason'),
          JSON_OBJECT('label', 'Inspector', 'source', 'inspector_full_name'),
          JSON_OBJECT('label', 'Decided At', 'source', 'decided_at'),
          JSON_OBJECT('label', 'Released to Inventory', 'source', 'released_label')
        )
      ),
      JSON_OBJECT('type', 'remarks', 'title', 'Other Observations', 'source', 'remarks'),
      JSON_OBJECT('type', 'signatures', 'labels', JSON_ARRAY('Quality Check', 'Approved By (GM)'))
    )
  ),
  1
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM quality_report_templates WHERE machine_id IS NULL AND report_type = 'INSPECTION_REPORT'
);

-- 4. Restore the default First Piece report (migration 054's layout) if missing. FPI is a sample
--    check taken before the bulk run, so it shows no produced quantity/weight - same as before.
INSERT INTO quality_report_templates (machine_id, report_type, template_name, layout_json, is_active)
SELECT NULL, 'FPI_REPORT', 'Default (First Piece Inspection)',
  JSON_OBJECT(
    'letterhead', JSON_OBJECT(
      'companyName', 'Triveni Enterprises',
      'tagline', 'Steel - Power - Services - Steel Service Centre',
      'certification', '(An ISO 9001:2015 Company)'
    ),
    'title', 'FIRST PIECE INSPECTION REPORT',
    'sections', JSON_ARRAY(
      JSON_OBJECT(
        'type', 'fieldGrid', 'title', 'Lot Information', 'columns', 3,
        'fields', JSON_ARRAY(
          JSON_OBJECT('label', 'Machine No.', 'source', 'machine_code'),
          JSON_OBJECT('label', 'Operator Name', 'source', 'operator_name'),
          JSON_OBJECT('label', 'Customer Name', 'source', 'customer_name'),
          JSON_OBJECT('label', 'Item Code', 'source', 'item_code'),
          JSON_OBJECT('label', 'Lot No.', 'source', 'lot_no'),
          JSON_OBJECT('label', 'Shift', 'source', 'shift_name'),
          JSON_OBJECT('label', 'Inspection Date', 'source', 'inspection_datetime'),
          JSON_OBJECT('label', 'Sample Size', 'source', 'sample_size')
        )
      ),
      JSON_OBJECT('type', 'otherParameters', 'title', 'Measured Parameters'),
      JSON_OBJECT(
        'type', 'fieldGrid', 'title', 'Inspection Decision', 'columns', 2,
        'fields', JSON_ARRAY(
          JSON_OBJECT('label', 'Status', 'source', 'status_label'),
          JSON_OBJECT('label', 'Quantity Accepted', 'source', 'quantity_accepted'),
          JSON_OBJECT('label', 'Quantity Rejected', 'source', 'quantity_rejected'),
          JSON_OBJECT('label', 'Rejection Reason', 'source', 'rejection_reason'),
          JSON_OBJECT('label', 'Inspector', 'source', 'inspector_full_name'),
          JSON_OBJECT('label', 'Decided At', 'source', 'decided_at')
        )
      ),
      JSON_OBJECT('type', 'remarks', 'title', 'Remarks', 'source', 'remarks'),
      JSON_OBJECT('type', 'signatures', 'labels', JSON_ARRAY('Quality Check', 'Approved By (Shift Supervisor)'))
    )
  ),
  1
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM quality_report_templates WHERE machine_id IS NULL AND report_type = 'FPI_REPORT'
);
