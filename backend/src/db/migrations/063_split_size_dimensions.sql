-- Item dimensions are now three separate numeric columns - thick, width, length (mm) - instead of
-- one combined "size" text ("2.00 x 1250 x 2500" / "3.80 X 150 X C"). The Production Order API sends
-- Thick / Width / Length separately; nothing stores them combined any more (combined text is built
-- for display only - utils/dimensions.js#formatDimensions). length is NULL for a coil / slit ("C").
--
-- For each table that carried size: add the columns, backfill them by splitting the existing size
-- text by position (Thickness x Width x Length; a non-numeric part such as "C" becomes NULL), then
-- drop size. Run scripts/checkSizeSplit.js first - it lists any size this split can't read.
--
-- Stock balances (finished_goods_inventory) and items are unique per dimension set. MariaDB treats
-- NULLs as distinct inside a unique key, so those keys use persistent *_k columns = IFNULL(x, 0)
-- (internal key columns only - never read by the app).

-- machine_planning
ALTER TABLE machine_planning
  ADD COLUMN IF NOT EXISTS thick DECIMAL(10,3) NULL COMMENT 'Thickness (mm)' AFTER size,
  ADD COLUMN IF NOT EXISTS width DECIMAL(10,3) NULL COMMENT 'Width (mm)' AFTER thick,
  ADD COLUMN IF NOT EXISTS length DECIMAL(10,3) NULL COMMENT 'Length (mm) - NULL for coil / slit' AFTER width;
UPDATE machine_planning SET
  thick = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 1 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)), NULL),
  width = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 2 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)), NULL),
  length = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 3 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)), NULL)
WHERE size IS NOT NULL AND TRIM(size) <> '';

-- quality_inspections
ALTER TABLE quality_inspections
  ADD COLUMN IF NOT EXISTS thick DECIMAL(10,3) NULL COMMENT 'Thickness (mm)' AFTER size,
  ADD COLUMN IF NOT EXISTS width DECIMAL(10,3) NULL COMMENT 'Width (mm)' AFTER thick,
  ADD COLUMN IF NOT EXISTS length DECIMAL(10,3) NULL COMMENT 'Length (mm) - NULL for coil / slit' AFTER width;
UPDATE quality_inspections SET
  thick = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 1 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)), NULL),
  width = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 2 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)), NULL),
  length = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 3 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)), NULL)
WHERE size IS NOT NULL AND TRIM(size) <> '';

-- items
ALTER TABLE items
  ADD COLUMN IF NOT EXISTS thick DECIMAL(10,3) NULL COMMENT 'Thickness (mm)' AFTER size,
  ADD COLUMN IF NOT EXISTS width DECIMAL(10,3) NULL COMMENT 'Width (mm)' AFTER thick,
  ADD COLUMN IF NOT EXISTS length DECIMAL(10,3) NULL COMMENT 'Length (mm) - NULL for coil / slit' AFTER width;
UPDATE items SET
  thick = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 1 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)), NULL),
  width = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 2 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)), NULL),
  length = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 3 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)), NULL)
WHERE size IS NOT NULL AND TRIM(size) <> '';

-- finished_goods_inventory
ALTER TABLE finished_goods_inventory
  ADD COLUMN IF NOT EXISTS thick DECIMAL(10,3) NULL COMMENT 'Thickness (mm)' AFTER size,
  ADD COLUMN IF NOT EXISTS width DECIMAL(10,3) NULL COMMENT 'Width (mm)' AFTER thick,
  ADD COLUMN IF NOT EXISTS length DECIMAL(10,3) NULL COMMENT 'Length (mm) - NULL for coil / slit' AFTER width;
UPDATE finished_goods_inventory SET
  thick = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 1 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)), NULL),
  width = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 2 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)), NULL),
  length = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 3 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)), NULL)
WHERE size IS NOT NULL AND TRIM(size) <> '';

-- inventory_transactions
ALTER TABLE inventory_transactions
  ADD COLUMN IF NOT EXISTS thick DECIMAL(10,3) NULL COMMENT 'Thickness (mm)' AFTER size,
  ADD COLUMN IF NOT EXISTS width DECIMAL(10,3) NULL COMMENT 'Width (mm)' AFTER thick,
  ADD COLUMN IF NOT EXISTS length DECIMAL(10,3) NULL COMMENT 'Length (mm) - NULL for coil / slit' AFTER width;
UPDATE inventory_transactions SET
  thick = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 1 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)), NULL),
  width = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 2 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)), NULL),
  length = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 3 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)), NULL)
WHERE size IS NOT NULL AND TRIM(size) <> '';

-- stock_transfers
ALTER TABLE stock_transfers
  ADD COLUMN IF NOT EXISTS thick DECIMAL(10,3) NULL COMMENT 'Thickness (mm)' AFTER size,
  ADD COLUMN IF NOT EXISTS width DECIMAL(10,3) NULL COMMENT 'Width (mm)' AFTER thick,
  ADD COLUMN IF NOT EXISTS length DECIMAL(10,3) NULL COMMENT 'Length (mm) - NULL for coil / slit' AFTER width;
UPDATE stock_transfers SET
  thick = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 1 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)), NULL),
  width = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 2 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)), NULL),
  length = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 3 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)), NULL)
WHERE size IS NOT NULL AND TRIM(size) <> '';

-- stock_adjustments
ALTER TABLE stock_adjustments
  ADD COLUMN IF NOT EXISTS thick DECIMAL(10,3) NULL COMMENT 'Thickness (mm)' AFTER size,
  ADD COLUMN IF NOT EXISTS width DECIMAL(10,3) NULL COMMENT 'Width (mm)' AFTER thick,
  ADD COLUMN IF NOT EXISTS length DECIMAL(10,3) NULL COMMENT 'Length (mm) - NULL for coil / slit' AFTER width;
UPDATE stock_adjustments SET
  thick = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 1 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)), NULL),
  width = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 2 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)), NULL),
  length = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 3 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)), NULL)
WHERE size IS NOT NULL AND TRIM(size) <> '';

-- stock_holds
ALTER TABLE stock_holds
  ADD COLUMN IF NOT EXISTS thick DECIMAL(10,3) NULL COMMENT 'Thickness (mm)' AFTER size,
  ADD COLUMN IF NOT EXISTS width DECIMAL(10,3) NULL COMMENT 'Width (mm)' AFTER thick,
  ADD COLUMN IF NOT EXISTS length DECIMAL(10,3) NULL COMMENT 'Length (mm) - NULL for coil / slit' AFTER width;
UPDATE stock_holds SET
  thick = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 1 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 1), 'x', -1)) AS DECIMAL(10,3)), NULL),
  width = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 2 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 2), 'x', -1)) AS DECIMAL(10,3)), NULL),
  length = IF((CHAR_LENGTH(LOWER(TRIM(size))) - CHAR_LENGTH(REPLACE(LOWER(TRIM(size)), 'x', '')) + 1) >= 3 AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) REGEXP '^[0-9]*[.]?[0-9]+$' AND CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)) > 0, CAST(TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(LOWER(TRIM(size)), 'x', 3), 'x', -1)) AS DECIMAL(10,3)), NULL)
WHERE size IS NOT NULL AND TRIM(size) <> '';

-- Keys that included size
ALTER TABLE finished_goods_inventory
  ADD COLUMN IF NOT EXISTS thick_k DECIMAL(10,3) AS (IFNULL(thick, 0)) PERSISTENT,
  ADD COLUMN IF NOT EXISTS width_k DECIMAL(10,3) AS (IFNULL(width, 0)) PERSISTENT,
  ADD COLUMN IF NOT EXISTS length_k DECIMAL(10,3) AS (IFNULL(length, 0)) PERSISTENT;
ALTER TABLE finished_goods_inventory DROP INDEX IF EXISTS uq_fgi_key, DROP INDEX IF EXISTS idx_fgi_item;
ALTER TABLE finished_goods_inventory
  ADD UNIQUE KEY uq_fgi_key (item_code, thick_k, width_k, length_k, lot_no, warehouse_id, location_id),
  ADD INDEX idx_fgi_item (item_code, thick, width, length);

ALTER TABLE inventory_transactions DROP INDEX IF EXISTS idx_it_item;
ALTER TABLE inventory_transactions ADD INDEX idx_it_item (item_code, thick, width, length, lot_no);

-- items: (item_code + size) uniqueness from migration 030 becomes (item_code + dimensions). Where
-- items is unique by item_code alone that key is left exactly as it is.
ALTER TABLE items
  ADD COLUMN IF NOT EXISTS thick_k DECIMAL(10,3) AS (IFNULL(thick, 0)) PERSISTENT,
  ADD COLUMN IF NOT EXISTS width_k DECIMAL(10,3) AS (IFNULL(width, 0)) PERSISTENT,
  ADD COLUMN IF NOT EXISTS length_k DECIMAL(10,3) AS (IFNULL(length, 0)) PERSISTENT;
ALTER TABLE items DROP INDEX IF EXISTS uq_items_code_size;
ALTER TABLE items ADD UNIQUE KEY IF NOT EXISTS uq_items_code_dims (item_code, thick_k, width_k, length_k);

-- Drop the combined column
ALTER TABLE machine_planning DROP COLUMN IF EXISTS size;
ALTER TABLE quality_inspections DROP COLUMN IF EXISTS size;
ALTER TABLE items DROP COLUMN IF EXISTS size;
ALTER TABLE finished_goods_inventory DROP COLUMN IF EXISTS size;
ALTER TABLE inventory_transactions DROP COLUMN IF EXISTS size;
ALTER TABLE stock_transfers DROP COLUMN IF EXISTS size;
ALTER TABLE stock_adjustments DROP COLUMN IF EXISTS size;
ALTER TABLE stock_holds DROP COLUMN IF EXISTS size;
