-- The external Production Order API (GET .../GetScheduleDetails/{date}) returns two ids per line
-- item, UniqueID and LineId, which its sibling update API (POST .../PostScheduleFromIoT/{Div},
-- called on Release to Inventory) requires back to identify the line. Stored exactly as received
-- (as text, so nothing is reformatted). Backend-only: no screen shows them. NULL for rows imported
-- from Excel or before this migration.
ALTER TABLE machine_planning
  ADD COLUMN ext_unique_id VARCHAR(50) NULL COMMENT 'UniqueID exactly as received from the Production Order API' AFTER source_order_no,
  ADD COLUMN ext_line_id VARCHAR(50) NULL COMMENT 'LineId exactly as received from the Production Order API' AFTER ext_unique_id;
