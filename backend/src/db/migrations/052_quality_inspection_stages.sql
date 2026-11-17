-- Redesigns quality_inspections to support more than one inspection per lot, so First Piece
-- Inspection (FPI, done right after setup/before the bulk run) and Last Piece Inspection (LPI,
-- today's sole flow - triggered on completion, gates inventory release, feeds OEE Quality%) can
-- coexist as two independent passes on the same machine_planning lot.
--
-- Every existing row is today's completion-triggered/release-gating/OEE-feeding pass, so it
-- backfills to stage = 'LPI' - this preserves that row's exact meaning going forward. The old
-- one-row-per-lot UNIQUE KEY becomes one-row-per-(lot, stage): for any lot that only ever has an
-- LPI row (all of them, until FPI is used going forward) this is exactly as restrictive as
-- before - no new duplicate rows become possible - while now also allowing one FPI row per lot
-- alongside it.
--
-- In-Process Observations are NOT a third stage here - see 053_quality_observations.sql for why
-- (different cardinality, different shape - no parameter-results/decision/release concept).

ALTER TABLE quality_inspections
  ADD COLUMN stage ENUM('FPI','LPI') NOT NULL DEFAULT 'LPI' AFTER machine_planning_id;

UPDATE quality_inspections SET stage = 'LPI';

ALTER TABLE quality_inspections
  DROP INDEX uq_qi_machine_planning,
  ADD UNIQUE KEY uq_qi_machine_planning_stage (machine_planning_id, stage);

CREATE INDEX idx_qi_stage_status ON quality_inspections(stage, status);

-- New inspection_type tier for FPI-specific Inspection Plan parameters/tolerances, resolved
-- through the existing Customer+Item 3-tier findMatchingPlan() unchanged - this is a 4th value
-- flowing through the same mechanism as INCOMING/IN_PROCESS/FINAL, nothing else about that
-- function changes. stage='LPI' keeps using inspection_type='FINAL' exactly as it does today;
-- stage='FPI' uses the new inspection_type='FPI'.
ALTER TABLE quality_inspections
  MODIFY COLUMN inspection_type ENUM('INCOMING','IN_PROCESS','FINAL','FPI') NOT NULL;

ALTER TABLE quality_inspection_plans
  MODIFY COLUMN inspection_type ENUM('INCOMING','IN_PROCESS','FINAL','FPI') NOT NULL;
