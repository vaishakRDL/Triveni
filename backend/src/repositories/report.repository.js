const { pool } = require('../config/database');

// Bulk, range-wide reads for the Reports module (report.service.js). Everything is fetched once for
// the whole requested date range and then bucketed in memory per shift window - looping the
// per-window queries the live Dashboard uses (machineInsights.service.js) over hundreds of
// machine x shift x date buckets would mean thousands of round trips.

const LINE_COLUMNS = `
  mp.id, mp.machine_id, mp.schedule_date, mp.shift_id, mp.quantity, mp.produced_qty,
  mp.thick, mp.width, mp.length, mp.coil_size, mp.coil_wt, mp.production_status,
  mp.production_start_at, mp.production_end_at, mp.item_code, mp.customer_name, mp.lot_no,
  COALESCE(NULLIF(mp.source_order_no, ''), po.order_no) AS order_no`;

/** Active machines (optionally narrowed to ids), with what the report needs for the weight formula
 * (machine_type) and Production Efficiency (production_rate = ideal sheets/slits per hour). */
async function findMachines(machineIds) {
  const filter = machineIds?.length ? 'AND id IN (:machineIds)' : '';
  const [rows] = await pool.query(
    `SELECT id, machine_code, machine_name, machine_type, production_rate, capacity_per_day
     FROM machines WHERE is_active = 1 ${filter} ORDER BY machine_code`,
    { machineIds }
  );
  return rows;
}

/** Lines scheduled (schedule_date + shift_id) on these machines within [fromDate, toDate] - the
 * planned side of every bucket. */
async function findPlannedLines(machineIds, fromDate, toDate) {
  if (!machineIds.length) return [];
  const [rows] = await pool.query(
    `SELECT ${LINE_COLUMNS}
     FROM machine_planning mp JOIN production_order po ON po.id = mp.order_id
     WHERE mp.machine_id IN (:machineIds) AND mp.schedule_date BETWEEN :fromDate AND :toDate AND mp.shift_id IS NOT NULL`,
    { machineIds, fromDate, toDate }
  );
  return rows;
}

/** Lines whose Start/Stop/Resume run window overlaps [rangeStart, rangeEnd) - the running-time side,
 * same overlap rule as poDetail.repository.js#findByMachineActualWindow. */
async function findRunningLines(machineIds, rangeStart, rangeEnd) {
  if (!machineIds.length) return [];
  const [rows] = await pool.query(
    `SELECT ${LINE_COLUMNS}
     FROM machine_planning mp JOIN production_order po ON po.id = mp.order_id
     WHERE mp.machine_id IN (:machineIds)
       AND mp.production_start_at IS NOT NULL
       AND mp.production_start_at < :rangeEnd
       AND (mp.production_end_at IS NULL OR mp.production_end_at > :rangeStart)`,
    { machineIds, rangeStart, rangeEnd }
  );
  return rows;
}

/** Every Produced Sheets / Slits change (manual save, MQTT / JSON reading, Reset) recorded in the
 * audit trail within the range, oldest first. These timestamps are what let production be credited
 * to the shift it actually happened in. */
async function findProducedQtyChanges(rangeStart, rangeEnd) {
  const [rows] = await pool.query(
    `SELECT id, record_id, old_value, new_value, created_at
     FROM audit_logs
     WHERE module = 'machine_planning' AND action = 'UPDATE'
       AND created_at >= :rangeStart AND created_at < :rangeEnd
       AND new_value LIKE '%produced_qty%'
     ORDER BY created_at ASC, id ASC`,
    { rangeStart, rangeEnd }
  );
  return rows;
}

/** The machine_planning lines behind a set of audit record ids (only those on the given machines). */
async function findLinesByIds(ids, machineIds) {
  if (!ids.length || !machineIds.length) return [];
  const [rows] = await pool.query(
    `SELECT ${LINE_COLUMNS}
     FROM machine_planning mp JOIN production_order po ON po.id = mp.order_id
     WHERE mp.id IN (:ids) AND mp.machine_id IN (:machineIds)`,
    { ids, machineIds }
  );
  return rows;
}

/** Downtime events that started within [rangeStart, rangeEnd) - the live Dashboard attributes an
 * event to the window it started in, so the report does the same. */
async function findDowntimeLogs(machineIds, rangeStart, rangeEnd) {
  if (!machineIds.length) return [];
  const [rows] = await pool.query(
    `SELECT dtl.id, dtl.machine_id, dtl.started_at, dtl.ended_at, dtr.reason_name
     FROM downtime_logs dtl
     JOIN downtime_reasons dtr ON dtr.id = dtl.reason_id
     WHERE dtl.machine_id IN (:machineIds) AND dtl.started_at >= :rangeStart AND dtl.started_at < :rangeEnd
     ORDER BY dtl.started_at`,
    { machineIds, rangeStart, rangeEnd }
  );
  return rows;
}

module.exports = { findMachines, findPlannedLines, findRunningLines, findProducedQtyChanges, findLinesByIds, findDowntimeLogs };
