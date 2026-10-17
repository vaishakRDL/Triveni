-- Per-customer Quality Report layouts. customer_id NULL is the default/fallback template - the
-- exact same tiering idea as quality_inspection_plans (migration 042): a customer-specific active
-- row wins if one exists, otherwise the one default row applies. Resolution lives in
-- qualityReportTemplate.repository.js#resolveTemplate.
--
-- layout_json only ever picks from a fixed whitelist of section types and field "source" keys
-- (see backend/src/services/qualityReportFields.js) - never arbitrary code/expressions - so the
-- admin builder screen stays a form (dropdowns/toggles), not a code editor, and rendering never
-- evaluates anything from the database.
CREATE TABLE IF NOT EXISTS quality_report_templates (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id   INT UNSIGNED NULL COMMENT 'NULL = default/fallback template',
  report_type   VARCHAR(50) NOT NULL DEFAULT 'INSPECTION_REPORT',
  template_name VARCHAR(150) NOT NULL,
  layout_json   JSON NOT NULL,
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_by    INT UNSIGNED NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by    INT UNSIGNED NULL,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_qrt_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  CONSTRAINT fk_qrt_created_by FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT fk_qrt_updated_by FOREIGN KEY (updated_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_qrt_customer_type ON quality_report_templates(customer_id, report_type, is_active);

-- Seeded default template reproduces today's hard-coded "SLITTING LINE PRODUCTION CUM INSPECTION
-- REPORT" layout exactly, so a customer with no template configured renders exactly as before.
INSERT INTO quality_report_templates (customer_id, report_type, template_name, layout_json, is_active) VALUES
(
  NULL,
  'INSPECTION_REPORT',
  'Default (Slitting Line)',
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
          JSON_OBJECT('label', 'Coil Wt (T)', 'source', 'coil_wt'),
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
          JSON_OBJECT('label', 'Quantity Produced', 'source', 'quantity_produced'),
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
);
