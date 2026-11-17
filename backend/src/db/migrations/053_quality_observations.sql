-- In-Process Quality Observations: ad-hoc quality issues raised during an ongoing production
-- run, distinct from the FPI/LPI inspection-report flow (quality_inspections). Deliberately a
-- separate table rather than a third `stage` value on quality_inspections - the shape doesn't
-- fit (no parameter-results/decision/release concept) and the cardinality is different (many
-- observations can be raised against the same lot, unlike the one-row-per-stage rule there).
--
-- machine_planning_id is nullable (unlike quality_inspections, which requires one) because an
-- observation can be raised against a machine/process/production_order in general, not
-- necessarily one specific running lot - and there is no uniqueness constraint on it, since
-- multiple observations per lot are expected.

CREATE TABLE quality_observation_no_sequences (
  sequence_date DATE PRIMARY KEY,
  last_number   INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE quality_observations (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  observation_no       VARCHAR(30) NOT NULL,
  machine_planning_id  INT UNSIGNED NULL COMMENT 'the lot/"Job Card" this was raised against, if any',
  production_order_id  INT UNSIGNED NULL,
  machine_id           INT UNSIGNED NOT NULL,
  shift_id             INT UNSIGNED NULL,
  -- Denormalized snapshot, same reasoning as quality_inspections' own snapshot fields - a later
  -- edit to the source lot never rewrites this observation's history.
  order_no             VARCHAR(30) NULL,
  lot_no               VARCHAR(50) NULL,
  item_code            VARCHAR(100) NULL,
  item_name            VARCHAR(150) NULL,
  customer_name        VARCHAR(150) NULL,
  defect_catalog_id    INT UNSIGNED NULL COMMENT 'reuses quality_defect_catalog - no separate defect-category enum',
  observation_details  VARCHAR(1000) NOT NULL,
  severity             ENUM('CRITICAL','MAJOR','MINOR') NOT NULL,
  quantity_affected    DECIMAL(14,2) NULL,
  corrective_action    VARCHAR(500) NULL,
  responsible_user_id  INT UNSIGNED NULL,
  status               ENUM('OPEN','IN_PROGRESS','RESOLVED','CLOSED') NOT NULL DEFAULT 'OPEN',
  raised_by            INT UNSIGNED NULL,
  raised_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at          DATETIME NULL,
  resolved_by          INT UNSIGNED NULL,
  closed_at            DATETIME NULL,
  closed_by            INT UNSIGNED NULL,
  created_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_qo_observation_no (observation_no),
  CONSTRAINT fk_qo_machine_planning FOREIGN KEY (machine_planning_id) REFERENCES machine_planning(id),
  CONSTRAINT fk_qo_production_order FOREIGN KEY (production_order_id) REFERENCES production_order(id),
  CONSTRAINT fk_qo_machine FOREIGN KEY (machine_id) REFERENCES machines(id),
  CONSTRAINT fk_qo_shift FOREIGN KEY (shift_id) REFERENCES shifts(id),
  CONSTRAINT fk_qo_defect FOREIGN KEY (defect_catalog_id) REFERENCES quality_defect_catalog(id),
  CONSTRAINT fk_qo_responsible FOREIGN KEY (responsible_user_id) REFERENCES users(id),
  CONSTRAINT fk_qo_raised_by FOREIGN KEY (raised_by) REFERENCES users(id),
  CONSTRAINT fk_qo_resolved_by FOREIGN KEY (resolved_by) REFERENCES users(id),
  CONSTRAINT fk_qo_closed_by FOREIGN KEY (closed_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE INDEX idx_qo_status ON quality_observations(status);
CREATE INDEX idx_qo_machine ON quality_observations(machine_id);
CREATE INDEX idx_qo_machine_planning ON quality_observations(machine_planning_id);
CREATE INDEX idx_qo_raised_at ON quality_observations(raised_at);

-- Same "Approval/Rework History" audit-trail pattern as quality_inspection_status_history.
CREATE TABLE quality_observation_status_history (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  observation_id INT UNSIGNED NOT NULL,
  from_status    VARCHAR(30) NULL,
  to_status      VARCHAR(30) NOT NULL,
  changed_by     INT UNSIGNED NULL,
  changed_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  remarks        VARCHAR(300) NULL,
  CONSTRAINT fk_qosh_observation FOREIGN KEY (observation_id) REFERENCES quality_observations(id) ON DELETE CASCADE,
  CONSTRAINT fk_qosh_changed_by FOREIGN KEY (changed_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE INDEX idx_qosh_observation ON quality_observation_status_history(observation_id, changed_at);
