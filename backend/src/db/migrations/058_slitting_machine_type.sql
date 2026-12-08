-- Produced Weight (utils/producedWeight.js) uses the slitting formula only for machines whose
-- machine_type is 'Slitting'; every other machine gets the sheet formula. Mark the slitting lines.
-- Codes differ between environments (SLITTED-1/2 in the plant database, SLITTING-1/2 in the
-- planner's reference sheet - see migration 049), so both spellings are covered.
UPDATE machines
SET machine_type = 'Slitting'
WHERE machine_code IN ('SLITTED-1', 'SLITTED-2', 'SLITTING-1', 'SLITTING-2');
