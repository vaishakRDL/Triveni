const { pool } = require('../config/database');

// Raw material coil stock - see db/migrations/066_coil_stock.sql and services/coilStock.service.js.

const REMAINING_SQL = '(c.opening_weight + c.additional_weight - c.consumed_weight)';

async function findByCoilNo(coilNo, connection = pool, { forUpdate = false } = {}) {
  const [rows] = await connection.query(`SELECT * FROM coils WHERE coil_no = :coilNo ${forUpdate ? 'FOR UPDATE' : ''}`, { coilNo });
  return rows[0] || null;
}

async function findById(id, connection = pool, { forUpdate = false } = {}) {
  const [rows] = await connection.query(`SELECT * FROM coils WHERE id = :id ${forUpdate ? 'FOR UPDATE' : ''}`, { id });
  return rows[0] || null;
}

async function create(data, connection) {
  const [result] = await connection.query(
    `INSERT INTO coils (coil_no, grade, coil_size, division, opening_weight, first_machine_planning_id, received_at, created_by)
     VALUES (:coilNo, :grade, :coilSize, :division, :openingWeight, :lineId, COALESCE(:receivedAt, NOW()), :userId)`,
    {
      coilNo: data.coilNo,
      grade: data.grade ?? null,
      coilSize: data.coilSize ?? null,
      division: data.division ?? null,
      openingWeight: data.openingWeight || 0,
      lineId: data.lineId ?? null,
      receivedAt: data.receivedAt ?? null,
      userId: data.userId ?? null,
    }
  );
  return result.insertId;
}

/** Fills grade / size on a coil only where they are still empty - the first known values stay. */
async function fillMissingDetails(id, { grade, coilSize }, connection) {
  await connection.query(`UPDATE coils SET grade = COALESCE(grade, :grade), coil_size = COALESCE(coil_size, :coilSize) WHERE id = :id`, {
    id,
    grade: grade || null,
    coilSize: coilSize || null,
  });
}

async function setOpening(id, weight, connection) {
  await connection.query(`UPDATE coils SET opening_weight = :weight WHERE id = :id`, { id, weight });
}

async function addTotals(id, { additional = 0, consumed = 0, shortage = 0 }, connection) {
  await connection.query(
    `UPDATE coils SET additional_weight = additional_weight + :additional, consumed_weight = consumed_weight + :consumed,
       shortage_weight = shortage_weight + :shortage WHERE id = :id`,
    { id, additional, consumed, shortage }
  );
}

async function insertTransaction(t, connection) {
  await connection.query(
    `INSERT INTO coil_transactions (coil_id, machine_planning_id, txn_type, requested_weight, stock_change, shortage_change, balance_after, remarks, created_by, created_at)
     VALUES (:coilId, :lineId, :type, :requested, :stockChange, :shortageChange, :balanceAfter, :remarks, :userId, COALESCE(:at, NOW()))`,
    {
      coilId: t.coilId,
      lineId: t.lineId ?? null,
      type: t.type,
      requested: t.requested || 0,
      stockChange: t.stockChange || 0,
      shortageChange: t.shortageChange || 0,
      balanceAfter: t.balanceAfter,
      remarks: t.remarks ?? null,
      userId: t.userId ?? null,
      at: t.at ?? null,
    }
  );
}

/** The coil's most recent ledger entry (to fold successive machine readings into one entry). */
async function findLatestTransaction(coilId, connection = pool) {
  const [[row]] = await connection.query(`SELECT * FROM coil_transactions WHERE coil_id = :coilId ORDER BY id DESC LIMIT 1`, { coilId });
  return row || null;
}

/** Adds a further consumption onto an existing CONSUMPTION entry (same line, nothing booked on the coil since). */
async function extendTransaction(id, t, connection) {
  await connection.query(
    `UPDATE coil_transactions
        SET requested_weight = requested_weight + :requested, stock_change = stock_change + :stockChange,
            shortage_change = shortage_change + :shortageChange, balance_after = :balanceAfter,
            remarks = :remarks, created_at = COALESCE(:at, NOW())
      WHERE id = :id`,
    { id, requested: t.requested, stockChange: t.stockChange, shortageChange: t.shortageChange, balanceAfter: t.balanceAfter, remarks: t.remarks, at: t.at ?? null }
  );
}

async function hasOpening(id, connection = pool) {
  const [[row]] = await connection.query(`SELECT COUNT(*) AS n FROM coil_transactions WHERE coil_id = :id AND txn_type = 'OPENING'`, {
    id,
  });
  return row.n > 0;
}

/** Net consumption already booked for one line, per coil. */
async function lineConsumption(lineId, connection) {
  const [rows] = await connection.query(
    `SELECT coil_id, SUM(requested_weight) AS requested, SUM(-stock_change) AS applied, SUM(shortage_change) AS shortage
     FROM coil_transactions
     WHERE machine_planning_id = :lineId AND txn_type IN ('CONSUMPTION', 'REVERSAL')
     GROUP BY coil_id`,
    { lineId }
  );
  return rows.map((r) => ({
    coilId: r.coil_id,
    requested: Number(r.requested) || 0,
    applied: Number(r.applied) || 0,
    shortage: Number(r.shortage) || 0,
  }));
}

async function findLineForSync(lineId, connection) {
  const [rows] = await connection.query(
    `SELECT mp.*, m.machine_type, COALESCE(NULLIF(mp.source_order_no, ''), po.order_no) AS line_order_no
     FROM machine_planning mp
     JOIN production_order po ON po.id = mp.order_id
     LEFT JOIN machines m ON m.id = mp.machine_id
     WHERE mp.id = :lineId FOR UPDATE`,
    { lineId }
  );
  return rows[0] || null;
}

async function setLocation(id, locationId, connection = pool) {
  await connection.query(`UPDATE coils SET location_id = :locationId WHERE id = :id`, { id, locationId });
}

async function setLineCoil(lineId, coilId, connection = pool) {
  await connection.query(`UPDATE machine_planning SET coil_id = :coilId WHERE id = :lineId`, { lineId, coilId });
}

// ------------------------------------------------------------------ report queries

function reportWhere(f) {
  const where = [];
  const params = {};
  if (f.from && f.to) {
    // Coils received in the period, or with consumption booked in it.
    where.push(`(c.received_at >= :from AND c.received_at < DATE_ADD(:to, INTERVAL 1 DAY) OR c.id IN (
      SELECT ct.coil_id FROM coil_transactions ct WHERE ct.txn_type IN ('CONSUMPTION','REVERSAL')
        AND ct.created_at >= :from AND ct.created_at < DATE_ADD(:to, INTERVAL 1 DAY)))`);
    params.from = f.from;
    params.to = f.to;
  }
  if (f.coilId) {
    where.push('c.id = :coilId');
    params.coilId = f.coilId;
  }
  if (f.coilNo) {
    where.push('c.coil_no LIKE :coilNo');
    params.coilNo = `%${f.coilNo}%`;
  }
  if (f.grade) {
    where.push('c.grade = :grade');
    params.grade = f.grade;
  }
  const lineConds = [];
  if (f.orderNo) {
    lineConds.push('(po.order_no LIKE :orderNo OR mp.source_order_no LIKE :orderNo)');
    params.orderNo = `%${f.orderNo}%`;
  }
  if (f.machineIds?.length) {
    lineConds.push('mp.machine_id IN (:machineIds)');
    params.machineIds = f.machineIds;
  }
  if (f.shiftIds?.length) {
    lineConds.push('mp.shift_id IN (:shiftIds)');
    params.shiftIds = f.shiftIds;
  }
  if (lineConds.length) {
    // Coils mapped to, or consumed by, a line matching the order / machine / shift filters.
    const lineSql = `SELECT mp.id, mp.coil_id FROM machine_planning mp JOIN production_order po ON po.id = mp.order_id WHERE ${lineConds.join(' AND ')}`;
    where.push(`c.id IN (
      SELECT fl.coil_id FROM (${lineSql}) fl WHERE fl.coil_id IS NOT NULL
      UNION
      SELECT ct2.coil_id FROM coil_transactions ct2 JOIN (${lineSql}) fl2 ON fl2.id = ct2.machine_planning_id)`);
  }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', params };
}

async function findReportCoils(f) {
  const { sql, params } = reportWhere(f);
  const [rows] = await pool.query(
    `SELECT c.*, ${REMAINING_SQL} AS remaining_weight,
       COALESCE(oc.order_count, 0) AS order_count, COALESCE(lc.line_count, 0) AS line_count, la.last_activity_at,
       wl.location_code, wl.location_name, w.warehouse_code, w.warehouse_name
     FROM coils c
     LEFT JOIN warehouse_locations wl ON wl.id = c.location_id
     LEFT JOIN warehouses w ON w.id = wl.warehouse_id
     LEFT JOIN (
       SELECT cl.coil_id, COUNT(DISTINCT mp.order_id) AS order_count
       FROM (SELECT coil_id, machine_planning_id FROM coil_transactions
             WHERE txn_type IN ('CONSUMPTION','REVERSAL') GROUP BY coil_id, machine_planning_id
             HAVING SUM(requested_weight) > 0) cl
       JOIN machine_planning mp ON mp.id = cl.machine_planning_id
       GROUP BY cl.coil_id) oc ON oc.coil_id = c.id
     LEFT JOIN (SELECT coil_id, COUNT(*) AS line_count FROM machine_planning WHERE coil_id IS NOT NULL GROUP BY coil_id) lc ON lc.coil_id = c.id
     LEFT JOIN (SELECT coil_id, MAX(created_at) AS last_activity_at FROM coil_transactions GROUP BY coil_id) la ON la.coil_id = c.id
     ${sql}
     ORDER BY c.received_at DESC, c.id DESC`,
    params
  );
  return rows;
}

/** Daily consumption (kg actually deducted, net of reversals) for the given coils within a date range. */
async function findDailyConsumption(coilIds, from, to) {
  if (!coilIds.length) return [];
  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(ct.created_at, '%Y-%m-%d') AS day, SUM(-ct.stock_change) AS consumed, SUM(ct.shortage_change) AS shortage
     FROM coil_transactions ct
     WHERE ct.coil_id IN (:coilIds) AND ct.txn_type IN ('CONSUMPTION','REVERSAL')
       AND ct.created_at >= :from AND ct.created_at < DATE_ADD(:to, INTERVAL 1 DAY)
     GROUP BY day ORDER BY day`,
    { coilIds, from, to }
  );
  return rows;
}

/** Every production line that consumed (or is mapped to) one coil, with its FG traceability. */
async function findCoilLines(coilId) {
  const [rows] = await pool.query(
    `SELECT mp.id, mp.item_code, mp.customer_name, mp.lot_no, mp.quantity, mp.produced_qty, mp.production_status,
            mp.production_start_at, mp.production_end_at, mp.thick, mp.width, mp.length, mp.coil_size, mp.coil_wt, mp.coil_id,
            mp.schedule_date, po.order_no AS main_order_no, COALESCE(NULLIF(mp.source_order_no, ''), po.order_no) AS order_no,
            m.machine_code, m.machine_name, m.machine_type, s.shift_name,
            (SELECT i.item_name FROM items i WHERE i.item_code = mp.item_code LIMIT 1) AS item_name,
            agg.requested, agg.applied, agg.shortage, agg.last_txn_id, agg.first_at,
            (SELECT ct.balance_after FROM coil_transactions ct WHERE ct.id = agg.last_txn_id) AS balance_after,
            (SELECT SUM(it.quantity) FROM inventory_transactions it
               JOIN quality_inspections qi ON qi.id = it.quality_inspection_id
               WHERE qi.machine_planning_id = mp.id AND it.transaction_type = 'QUALITY_ACCEPTANCE') AS fg_received_kg
     FROM machine_planning mp
     JOIN production_order po ON po.id = mp.order_id
     LEFT JOIN machines m ON m.id = mp.machine_id
     LEFT JOIN shifts s ON s.id = mp.shift_id
     LEFT JOIN (
       SELECT machine_planning_id, SUM(requested_weight) AS requested, SUM(-stock_change) AS applied,
              SUM(shortage_change) AS shortage, MAX(id) AS last_txn_id, MIN(created_at) AS first_at
       FROM coil_transactions
       WHERE coil_id = :coilId AND txn_type IN ('CONSUMPTION','REVERSAL')
       GROUP BY machine_planning_id
     ) agg ON agg.machine_planning_id = mp.id
     WHERE mp.coil_id = :coilId OR agg.machine_planning_id IS NOT NULL
     ORDER BY COALESCE(agg.first_at, mp.production_end_at, mp.production_start_at) ASC, mp.id ASC`,
    { coilId }
  );
  return rows;
}

async function findTransactions(coilId) {
  const [rows] = await pool.query(
    `SELECT ct.*, u.full_name AS created_by_name, COALESCE(NULLIF(mp.source_order_no, ''), po.order_no) AS order_no, mp.item_code
     FROM coil_transactions ct
     LEFT JOIN users u ON u.id = ct.created_by
     LEFT JOIN machine_planning mp ON mp.id = ct.machine_planning_id
     LEFT JOIN production_order po ON po.id = mp.order_id
     WHERE ct.coil_id = :coilId
     ORDER BY ct.id DESC`,
    { coilId }
  );
  return rows;
}

async function findGrades() {
  const [rows] = await pool.query(`SELECT DISTINCT grade FROM coils WHERE grade IS NOT NULL AND grade <> '' ORDER BY grade`);
  return rows.map((r) => r.grade);
}

module.exports = {
  findByCoilNo,
  findById,
  create,
  fillMissingDetails,
  setOpening,
  addTotals,
  insertTransaction,
  findLatestTransaction,
  extendTransaction,
  hasOpening,
  lineConsumption,
  findLineForSync,
  setLineCoil,
  setLocation,
  findReportCoils,
  findDailyConsumption,
  findCoilLines,
  findTransactions,
  findGrades,
};
