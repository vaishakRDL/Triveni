-- Finished Goods stock is now counted in KG (produced weight), not Sheets/Slits:
--   finished_goods_inventory.available_qty / reserved_qty / hold_qty, inventory_transactions.quantity,
--   stock_transfers / stock_holds / stock_adjustments.quantity  -> all KG from here on.
-- The Sheets/Slits count is kept alongside, for reference, on the transaction that brought the stock
-- in (a Quality release); manual movements are entered in KG only, so their pieces stay NULL.
-- Existing rows are converted by scripts/convertInventoryToKg.js (run once after this migration).
ALTER TABLE inventory_transactions
  ADD COLUMN IF NOT EXISTS pieces DECIMAL(14,2) NULL COMMENT 'Sheets / Slits - reference only (stock is quantity, in KG)' AFTER quantity;
