-- Pivots Quality Report templates from per-customer to per-machine. machine_id on
-- quality_inspections is already a real, always-set FK (never free text, unlike customer_name) -
-- a far cleaner resolution key than the customer_id best-effort name-match added in migration 046,
-- which is dropped here as it has no other consumer.
ALTER TABLE quality_inspections
  DROP FOREIGN KEY fk_qi_customer,
  DROP INDEX idx_qi_customer_id,
  DROP COLUMN customer_id;

-- quality_report_templates.customer_id (migration 047) becomes machine_id: NULL still means the
-- default/fallback template, a machine-specific active row still wins over it - same tiering,
-- just resolved by machine_id (always present on quality_inspections) instead of a resolved
-- customer_id.
ALTER TABLE quality_report_templates
  DROP FOREIGN KEY fk_qrt_customer,
  DROP INDEX idx_qrt_customer_type,
  DROP COLUMN customer_id,
  ADD COLUMN machine_id INT UNSIGNED NULL COMMENT 'NULL = default/fallback template' AFTER id,
  ADD CONSTRAINT fk_qrt_machine FOREIGN KEY (machine_id) REFERENCES machines(id) ON DELETE SET NULL;

CREATE INDEX idx_qrt_machine_type ON quality_report_templates(machine_id, report_type, is_active);
