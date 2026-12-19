const { pool } = require('../config/database');
const ApiError = require('../utils/ApiError');
const { pickDimensions, formatDimensions } = require('../utils/dimensions');

// One balance row per (item, thick, width, length, lot, warehouse, location). Dimensions may be
// NULL (length is NULL for coil / slit), so they're matched null-safe (<=>).
const KEY_WHERE = `item_code = :itemCode AND thick <=> :thick AND width <=> :width AND length <=> :length
       AND lot_no = :lotNo AND warehouse_id = :warehouseId AND location_id = :locationId`;
const keyParams = ({ itemCode, lotNo, warehouseId, locationId, ...rest }) => ({
  itemCode,
  ...pickDimensions(rest),
  lotNo: lotNo || '',
  warehouseId,
  locationId,
});

/** Locks (SELECT ... FOR UPDATE) and returns the balance row for one (item, dimensions, lot,
 * warehouse, location), or null if it doesn't exist yet - MUST be called with a connection already inside an
 * open transaction, same convention as every other row-locking helper in this codebase. */
async function lockRow(key, connection) {
  const [rows] = await connection.query(`SELECT * FROM finished_goods_inventory WHERE ${KEY_WHERE} FOR UPDATE`, keyParams(key));
  return rows[0] || null;
}

/** Adds to available_qty, creating the balance row if this (item,dimensions,lot,warehouse,location)
 * combination has never been stocked before. Used by Quality Acceptance, Transfer-In, and
 * Adjustment-In. */
async function increaseAvailable({ quantity, ...key }, connection) {
  // ON DUPLICATE KEY works on uq_fgi_key, which uses the IFNULL(...)-based *_k columns.
  await connection.query(
    `INSERT INTO finished_goods_inventory (item_code, thick, width, length, lot_no, warehouse_id, location_id, available_qty)
     VALUES (:itemCode, :thick, :width, :length, :lotNo, :warehouseId, :locationId, :quantity)
     ON DUPLICATE KEY UPDATE available_qty = available_qty + VALUES(available_qty)`,
    { ...keyParams(key), quantity }
  );
}

/** Decreases available_qty, refusing to let it go negative (rule: inventory must never go
 * negative). Locks the row first so two concurrent dispatches/transfers/adjustments against the
 * same balance can't both read a stale "enough stock" answer. */
async function decreaseAvailable({ quantity, ...key }, connection) {
  const row = await lockRow(key, connection);
  const available = Number(row?.available_qty) || 0;
  if (available < quantity) {
    const dims = formatDimensions(pickDimensions(key));
    throw ApiError.badRequest(
      `Insufficient available stock for ${key.itemCode}${dims ? ` (${dims})` : ''}: have ${available}, need ${quantity}`
    );
  }
  await connection.query(
    `UPDATE finished_goods_inventory SET available_qty = available_qty - :quantity WHERE ${KEY_WHERE}`,
    { ...keyParams(key), quantity }
  );
}

/** Moves quantity from available to hold (Stock Hold) - total on-hand is unchanged. */
async function moveToHold({ quantity, ...key }, connection) {
  const row = await lockRow(key, connection);
  const available = Number(row?.available_qty) || 0;
  if (available < quantity) {
    throw ApiError.badRequest(`Insufficient available stock to hold for ${key.itemCode}: have ${available}, need ${quantity}`);
  }
  await connection.query(
    `UPDATE finished_goods_inventory SET available_qty = available_qty - :quantity, hold_qty = hold_qty + :quantity WHERE ${KEY_WHERE}`,
    { ...keyParams(key), quantity }
  );
}

/** Moves quantity back from hold to available (Stock Release). */
async function releaseFromHold({ quantity, ...key }, connection) {
  const row = await lockRow(key, connection);
  const held = Number(row?.hold_qty) || 0;
  if (held < quantity) {
    throw ApiError.badRequest(`Insufficient held stock to release for ${key.itemCode}: on hold ${held}, need ${quantity}`);
  }
  await connection.query(
    `UPDATE finished_goods_inventory SET available_qty = available_qty + :quantity, hold_qty = hold_qty - :quantity WHERE ${KEY_WHERE}`,
    { ...keyParams(key), quantity }
  );
}

/** Per Item + dimensions rollup across every batch/warehouse/location - "Get Inventory". */
async function getSummary({ itemCode } = {}) {
  const where = itemCode ? 'WHERE item_code = :itemCode' : '';
  const [rows] = await pool.query(
    `SELECT item_code, thick, width, length,
            SUM(available_qty) AS available_qty, SUM(reserved_qty) AS reserved_qty, SUM(hold_qty) AS hold_qty,
            SUM(available_qty + reserved_qty + hold_qty) AS total_qty
     FROM finished_goods_inventory ${where}
     GROUP BY item_code, thick, width, length ORDER BY item_code, thick, width, length`,
    { itemCode }
  );
  return rows;
}

/** Per-batch, per-warehouse, per-location breakdown - "Get Batch Stock". */
async function getBatchStock({ itemCode, lotNo, ...dimensionFilter } = {}) {
  const conditions = [];
  const params = {};
  if (itemCode) {
    conditions.push('fgi.item_code = :itemCode');
    params.itemCode = itemCode;
  }
  // Each dimension filters only when given (a blank filter field means "any").
  for (const [key, value] of Object.entries(pickDimensions(dimensionFilter))) {
    if (value == null) continue;
    conditions.push(`fgi.${key} = :${key}`);
    params[key] = value;
  }
  if (lotNo) {
    conditions.push('fgi.lot_no = :lotNo');
    params.lotNo = lotNo;
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(
    `SELECT fgi.*, w.warehouse_code, w.warehouse_name, wl.location_code, wl.location_name,
            -- Reference only (stock itself is KG): Sheets / Slits released to stock for this lot.
            (SELECT SUM(it.pieces) FROM inventory_transactions it
              WHERE it.transaction_type = 'QUALITY_ACCEPTANCE' AND it.item_code = fgi.item_code
                AND it.thick <=> fgi.thick AND it.width <=> fgi.width AND it.length <=> fgi.length
                AND it.lot_no = fgi.lot_no) AS released_pieces
     FROM finished_goods_inventory fgi
     JOIN warehouses w ON w.id = fgi.warehouse_id
     JOIN warehouse_locations wl ON wl.id = fgi.location_id
     ${where}
     ORDER BY fgi.item_code, fgi.thick, fgi.width, fgi.length, fgi.lot_no`,
    params
  );
  return rows;
}

module.exports = { lockRow, increaseAvailable, decreaseAvailable, moveToHold, releaseFromHold, getSummary, getBatchStock };
