-- Extends the generic polymorphic attachment store (quality_attachments, qualityUpload.js,
-- GET /quality-attachments/:id/file) to cover Observations too - no new attachment system needed.
ALTER TABLE quality_attachments
  MODIFY COLUMN entity_type ENUM('INSPECTION','DEFECT','CAPA','OBSERVATION') NOT NULL;

-- Default First Piece Inspection report template (machine_id NULL = fallback, same tiering as
-- the existing INSPECTION_REPORT default from migration 047/048). Reuses the exact same
-- whitelisted section/field vocabulary (qualityReportFields.js) - no new renderer. Simpler than
-- the Last Piece / slitting-line layout since FPI is a single-piece go/no-go check: lot info,
-- the measured parameters (whatever the matched FPI Inspection Plan defines, or ad-hoc), the
-- decision, remarks, and sign-off.
INSERT INTO quality_report_templates (machine_id, report_type, template_name, layout_json, is_active) VALUES
(
  NULL,
  'FPI_REPORT',
  'Default (First Piece Inspection)',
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
);
