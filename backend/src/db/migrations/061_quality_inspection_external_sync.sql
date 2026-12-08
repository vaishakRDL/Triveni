-- Releasing a Last Piece inspection to inventory now also reports the line item's produced quantity
-- back to the external scheduling software (POST {PRODUCED_QTY_API_URL}/{division} - see
-- services/externalProducedQtySync.service.js). These columns are that call's outbox state, kept
-- on the inspection itself since each inspection is released (and therefore reported) exactly once:
--   ext_sync_status   NULL     - never released (or released before this feature existed)
--                     PENDING  - released, call not made yet (set inside the release transaction)
--                     SENDING  - a sender has claimed it (claim expires, so a crash can't strand it)
--                     SENT     - external system accepted it; never sent again
--                     FAILED   - last attempt failed; retried in the background / by hand
ALTER TABLE quality_inspections
  ADD COLUMN ext_sync_status ENUM('PENDING', 'SENDING', 'SENT', 'FAILED') NULL AFTER released_by,
  ADD COLUMN ext_sync_attempts INT UNSIGNED NOT NULL DEFAULT 0 AFTER ext_sync_status,
  ADD COLUMN ext_sync_claimed_at DATETIME NULL AFTER ext_sync_attempts,
  ADD COLUMN ext_synced_at DATETIME NULL AFTER ext_sync_claimed_at,
  ADD COLUMN ext_sync_error VARCHAR(500) NULL AFTER ext_synced_at,
  ADD COLUMN ext_sync_response TEXT NULL AFTER ext_sync_error;

CREATE INDEX idx_qi_ext_sync_status ON quality_inspections(ext_sync_status);
