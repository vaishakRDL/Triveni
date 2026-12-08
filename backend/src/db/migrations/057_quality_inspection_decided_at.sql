-- A real decision timestamp on quality_inspections. Before this, two things read the wrong column:
--   * The report's "Decided At" field resolved to updated_at, which also moves on release to
--     inventory (markReleased) - so a released report showed its release time as its decision time.
--   * OEE Quality% (sumQualityForMachineShift) bucketed inspections into shifts by
--     inspection_datetime, which is set when the inspection is *started* - an LPI started in one
--     shift and decided in the next was counted against the first.
-- decided_at is set by every recordDecision call (the latest decision wins, same as the
-- quantity_accepted/quantity_rejected it timestamps) and is NULL until a first decision exists.

ALTER TABLE quality_inspections
  ADD COLUMN decided_at DATETIME NULL AFTER remarks;

-- Backfill from the status trail: the most recent transition into a decision status (anything
-- other than UNDER_INSPECTION - reopen/resume rows always move *to* UNDER_INSPECTION).
UPDATE quality_inspections qi
JOIN (
  SELECT inspection_id, MAX(changed_at) AS decided_at
  FROM quality_inspection_status_history
  WHERE to_status <> 'UNDER_INSPECTION'
  GROUP BY inspection_id
) h ON h.inspection_id = qi.id
SET qi.decided_at = h.decided_at
WHERE qi.decided_at IS NULL;

CREATE INDEX idx_qi_machine_stage_decided ON quality_inspections(machine_id, stage, decided_at);
