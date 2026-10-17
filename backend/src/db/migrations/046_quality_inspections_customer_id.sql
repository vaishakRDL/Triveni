-- Adds a real customer_id FK alongside quality_inspections.customer_name (kept as-is, still the
-- frozen snapshot - see the column comment on migration 029). This is purely an additional
-- resolved link for the customer-specific Quality Report template feature (migration 047): a
-- direct join is cheaper and simpler there than re-running the free-text best-effort match
-- (customer.repository.js#findByName) that startInspection already does today at creation time -
-- see qualityInspection.service.js#startInspection, which now also stores what it resolves.
--
-- Same "resolve, don't enforce" spirit as customers.repository.js#findByName: ON DELETE SET NULL,
-- and rows where no customer master row matches (typos, retired customers, free-text-only entries)
-- simply keep customer_id NULL and fall back to the default report template - never a hard failure.
ALTER TABLE quality_inspections
  ADD COLUMN customer_id INT UNSIGNED NULL AFTER customer_name,
  ADD CONSTRAINT fk_qi_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL;

CREATE INDEX idx_qi_customer_id ON quality_inspections(customer_id);

-- Backfill existing rows with the same case/whitespace-insensitive name match findByName uses.
UPDATE quality_inspections qi
JOIN customers c ON LOWER(TRIM(c.customer_name)) = LOWER(TRIM(qi.customer_name))
SET qi.customer_id = c.id
WHERE qi.customer_id IS NULL;
