-- Customer <-> Item mapping: which items are associated with which customer. A pure many-to-many
-- link, not master data with its own history - unlike customers/items themselves (soft-deleted,
-- see migrations 039/040 and item.repository.js#deactivate), a mapping row isn't referenced by any
-- other record, so removing one is a plain hard DELETE (see customerItem.repository.js#replaceForCustomer).
-- Reference-only for now, same as the Customer and Item masters themselves - nothing elsewhere in
-- the app (Production Plan upload, Machine Planning, etc.) is restricted by it yet.

CREATE TABLE IF NOT EXISTS customer_items (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  item_id     INT UNSIGNED NOT NULL,
  created_by  INT UNSIGNED NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_customer_item (customer_id, item_id),
  CONSTRAINT fk_ci_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  CONSTRAINT fk_ci_item FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE,
  CONSTRAINT fk_ci_created_by FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_ci_item ON customer_items(item_id);
