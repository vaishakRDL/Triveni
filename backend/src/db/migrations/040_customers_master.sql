-- Re-creates the Customer master, dropped in migration 011 back when Customer was decided to be
-- free text on machine_planning with no screen ever reading/writing a customers table. It's
-- reintroduced now purely as a standalone lookup/reference master (Customer & Item Management),
-- the same relationship the `items` table already has to machine_planning.customer_name/item_code
-- - both stay free text there; nothing is backfilled or made to reference this table by FK.

CREATE TABLE IF NOT EXISTS customers (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_code  VARCHAR(50)  NOT NULL,
  customer_name  VARCHAR(150) NOT NULL,
  contact_person VARCHAR(100) NULL,
  phone          VARCHAR(30)  NULL,
  email          VARCHAR(150) NULL,
  address        VARCHAR(255) NULL,
  is_active      TINYINT(1)   NOT NULL DEFAULT 1,
  created_by     INT UNSIGNED NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_by     INT UNSIGNED NULL,
  updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customers_code (customer_code),
  CONSTRAINT fk_customers_created_by FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT fk_customers_updated_by FOREIGN KEY (updated_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_customers_name ON customers(customer_name);
