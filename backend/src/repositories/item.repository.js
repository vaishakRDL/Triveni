const { pool } = require('../config/database');
const { pickDimensions } = require('../utils/dimensions');

// Items are identified by item_code + Thick / Width / Length (each may be NULL - matched null-safe).
async function findByCode(itemCode, dims = {}, connection = pool) {
  const { thick, width, length } = pickDimensions(dims);
  const [rows] = await connection.query(
    `SELECT * FROM items WHERE item_code = :itemCode AND thick <=> :thick AND width <=> :width AND length <=> :length`,
    { itemCode, thick, width, length }
  );
  return rows[0] || null;
}

/** Batch-resolves item codes to rows (active items only) - used by the Production Order Excel
 * import to check each row's Item column is actually registered in the Items master before
 * accepting it, mirroring machineRepository.findCodesMap's same active-only existence check for
 * the Machine column. */
async function findCodesMap(itemCodes, connection = pool) {
  if (!itemCodes.length) return new Map();
  const [rows] = await connection.query(`SELECT * FROM items WHERE item_code IN (:itemCodes) AND is_active = 1`, { itemCodes });
  return new Map(rows.map((r) => [r.item_code, r]));
}

// activeOnly defaults true - every existing caller (ItemSizeField's picker, Excel import lookups)
// wants active items only; the master screen passes false to also show deactivated ones.
async function findAll({ activeOnly = true, search, limit, offset }) {
  const conditions = [];
  const params = {};
  if (activeOnly) conditions.push('is_active = 1');
  if (search) {
    conditions.push('(item_code LIKE :search OR item_name LIKE :search)');
    params.search = `%${search}%`;
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT * FROM items ${where} ORDER BY item_code, thick, width, length LIMIT :limit OFFSET :offset`,
    { ...params, limit, offset }
  );
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM items ${where}`, params);
  return { rows, total };
}

async function findById(id, connection = pool) {
  const [rows] = await connection.query(`SELECT * FROM items WHERE id = :id`, { id });
  return rows[0] || null;
}

/** Explicit create for the Items master screen - unlike upsert() below, this throws a conflict
 * (via item.service.js checking findByCode first) instead of silently overwriting an existing
 * item_code + dimensions, since a deliberate "Add Item" action should never quietly clobber another row. */
async function create(data) {
  const [result] = await pool.query(
    `INSERT INTO items (item_code, thick, width, length, item_name, uom)
     VALUES (:itemCode, :thick, :width, :length, :itemName, :uom)`,
    {
      itemCode: data.itemCode,
      ...pickDimensions(data),
      itemName: data.itemName,
      uom: data.uom || 'PCS',
    }
  );
  return findById(result.insertId);
}

// item_code and dimensions are immutable once created (together they're the row's identity - changing
// either would silently detach it from every machine_planning row that already carries that free-
// text item_code) - only the descriptive fields and active state can change.
async function update(id, data, connection = pool) {
  await connection.query(
    `UPDATE items
     SET item_name = :itemName, uom = :uom, is_active = :isActive
     WHERE id = :id`,
    {
      id,
      itemName: data.itemName,
      uom: data.uom || 'PCS',
      isActive: data.isActive ?? 1,
    }
  );
  return findById(id, connection);
}

/** Soft-delete: flips is_active off rather than a hard DELETE - an item already referenced by
 * free-text item_code on historical machine_planning/production_order/inventory rows must never
 * vanish from that history, it just disappears from active pickers going forward. */
async function deactivate(id) {
  await pool.query(`UPDATE items SET is_active = 0 WHERE id = :id`, { id });
}

/** Upsert by (item_code, thick, width, length) - not called from any route any more (the Items master screen uses
 * create()/update() above instead, which distinguish "already exists" as a real conflict), kept
 * only in case a future bulk-import path wants "create or overwrite" semantics again. */
async function upsert({ itemCode, itemName, uom, ...dimensions }, connection = pool) {
  const dims = pickDimensions(dimensions);
  await connection.query(
    `INSERT INTO items (item_code, thick, width, length, item_name, uom)
     VALUES (:itemCode, :thick, :width, :length, :itemName, :uom)
     ON DUPLICATE KEY UPDATE item_name = VALUES(item_name), uom = VALUES(uom)`,
    {
      itemCode,
      ...dims,
      itemName: itemName || itemCode,
      uom: uom || 'PCS',
    }
  );
  return findByCode(itemCode, dims, connection);
}

/**
 * Auto-provisions items master rows from a Production Order upload: one INSERT IGNORE per unique
 * (item_code, thick, width, length) combination in the batch, so a combination that already exists is left completely
 * untouched (unlike upsert(), which intentionally overwrites - this path only fills in what's
 * missing, since the Excel row has no item_name/uom to safely overwrite an existing item with).
 * Callers should already have deduped `items` to one entry per (itemCode, thick, width, length).
 */
async function ensureExist(items, connection = pool) {
  if (!items.length) return;
  const values = items.map((i) => {
    const d = pickDimensions(i);
    return [i.itemCode, d.thick, d.width, d.length, i.itemName || i.itemCode];
  });
  await connection.query(`INSERT IGNORE INTO items (item_code, thick, width, length, item_name) VALUES ?`, [values]);
}

module.exports = { findByCode, findCodesMap, findAll, findById, create, update, deactivate, upsert, ensureExist };
