-- Raw material (coil) stock & consumption tracking.
--
-- coils            one row per coil number (unique). Opening stock = the coil weight (Coil Wt)
--                  entered the first time the coil was mapped to a production line in the operator
--                  app; additional stock is added from the Coil Consumption report.
-- coil_transactions the ledger behind every movement of a coil's stock: OPENING, ADDITIONAL,
--                  CONSUMPTION (a completed line's produced weight) and REVERSAL (a correction /
--                  reopening / coil change on a line). History is never updated or deleted.
-- machine_planning.coil_id  the coil a production line is mapped to.
--
--   Remaining (closing) = opening + additional - consumed
-- Consumption never drives the balance below 0: any weight beyond the remaining stock is recorded
-- as shortage (the coil is flagged Over-consumed in the report).
CREATE TABLE IF NOT EXISTS coils (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  coil_no            VARCHAR(50)   NOT NULL,
  grade              VARCHAR(50)   NULL,
  coil_size          VARCHAR(50)   NULL,
  division           VARCHAR(20)   NULL COMMENT 'Division of the line the coil was first mapped to',
  opening_weight     DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'kg',
  additional_weight  DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'kg',
  consumed_weight    DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'kg actually deducted from stock',
  shortage_weight    DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'kg consumed beyond the available stock',
  first_machine_planning_id INT UNSIGNED NULL,
  received_at        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'when the coil was first mapped',
  created_by         INT UNSIGNED  NULL,
  created_at         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_coils_coil_no (coil_no),
  KEY idx_coils_grade (grade),
  KEY idx_coils_received (received_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS coil_transactions (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  coil_id             INT UNSIGNED  NOT NULL,
  machine_planning_id INT UNSIGNED  NULL,
  txn_type            ENUM('OPENING', 'ADDITIONAL', 'CONSUMPTION', 'REVERSAL') NOT NULL,
  requested_weight    DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'kg the line asked for (+ consumption / - reversal)',
  stock_change        DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'effect on remaining stock (+ in / - out)',
  shortage_change     DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT 'effect on shortage (+ / -)',
  balance_after       DECIMAL(12,2) NOT NULL COMMENT 'remaining stock after this transaction',
  remarks             VARCHAR(255)  NULL,
  created_by          INT UNSIGNED  NULL,
  created_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ct_coil (coil_id, id),
  KEY idx_ct_line (machine_planning_id),
  KEY idx_ct_created (created_at),
  CONSTRAINT fk_ct_coil FOREIGN KEY (coil_id) REFERENCES coils(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE machine_planning
  ADD COLUMN coil_id INT UNSIGNED NULL AFTER coil_wt,
  ADD KEY idx_mp_coil (coil_id);

INSERT INTO permissions (permission_code, module)
VALUES ('coil.view', 'coil'), ('coil.manage', 'coil')
ON DUPLICATE KEY UPDATE module = VALUES(module);

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.role_code IN ('ADMIN', 'SUPER_ADMIN') AND p.permission_code IN ('coil.view', 'coil.manage');
