const { pool, withTransaction } = require('../config/database');

/** Items currently mapped to one customer, joined for display (code/name/thick/width/length/uom) - ordered by
 * item_code the same way the Items master itself lists them. */
async function findByCustomer(customerId, connection = pool) {
  const [rows] = await connection.query(
    `SELECT ci.id, ci.item_id, i.item_code, i.item_name, i.thick, i.width, i.length, i.uom
     FROM customer_items ci
     JOIN items i ON i.id = ci.item_id
     WHERE ci.customer_id = :customerId
     ORDER BY i.item_code, i.thick, i.width, i.length`,
    { customerId }
  );
  return rows;
}

/** Replaces this customer's whole mapped-item set in one call - same "delete then insert the new
 * set" semantics as role_permissions (see role.repository.js#replacePermissions), simplest correct
 * behavior for "here's exactly what should be mapped now" rather than separate add/remove calls. */
async function replaceForCustomer(customerId, itemIds, createdBy) {
  await withTransaction(async (connection) => {
    await connection.query(`DELETE FROM customer_items WHERE customer_id = :customerId`, { customerId });
    if (itemIds.length) {
      const values = itemIds.map((itemId) => [customerId, itemId, createdBy ?? null]);
      await connection.query(`INSERT INTO customer_items (customer_id, item_id, created_by) VALUES ?`, [values]);
    }
  });
  return findByCustomer(customerId);
}

module.exports = { findByCustomer, replaceForCustomer };
