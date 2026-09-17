-- Inspection Plans move to the Customer-Item level: a plan going forward is created for one
-- customer + one item, not just an item code alone (see qualityInspectionPlan.validator.js, which
-- now requires both). customer_id is a real FK into the new Customers master (migration 040) -
-- ON DELETE SET NULL rather than CASCADE, since a plan losing its customer link should fall back
-- to being unmatched-by-customer rather than disappear.
--
-- Existing plans (item-only, or fully generic with item_code also NULL - e.g. "Slitting Line
-- Inspection") are left exactly as they are, customer_id NULL, and keep matching exactly as
-- before - qualityInspectionPlan.repository.js#findMatchingPlan still falls back to them when no
-- customer+item-specific plan exists. Nothing here is backfilled or forced.
ALTER TABLE quality_inspection_plans
  ADD COLUMN customer_id INT UNSIGNED NULL AFTER item_code,
  ADD CONSTRAINT fk_qip_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;

CREATE INDEX idx_qip_customer_item ON quality_inspection_plans(customer_id, item_code);
