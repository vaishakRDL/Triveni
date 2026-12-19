const { pool } = require('../config/database');
const { computeProducedWeight } = require('../utils/producedWeight');

/**
 * Read-only aggregate queries used by the AI assistant (services/chatbot.service.js).
 * Every query here is a small summary - the assistant never pulls raw tables into a prompt.
 * `days` = 1 means "today", 7 = last 7 days incl. today, 30 = last 30 days.
 */

async function downtimeByReason(days) {
  const [rows] = await pool.query(
    `SELECT r.reason_name AS reason,
            COUNT(*) AS events,
            ROUND(SUM(TIMESTAMPDIFF(SECOND, dl.started_at, IFNULL(dl.ended_at, NOW()))) / 60) AS minutes
       FROM downtime_logs dl
       JOIN downtime_reasons r ON r.id = dl.reason_id
      WHERE dl.started_at >= CURDATE() - INTERVAL :back DAY
      GROUP BY r.id, r.reason_name
      ORDER BY minutes DESC
      LIMIT 10`,
    { back: days - 1 }
  );
  return rows.map((r) => ({ reason: r.reason, events: Number(r.events), minutes: Number(r.minutes) || 0 }));
}

async function downtimeByMachine(days) {
  const [rows] = await pool.query(
    `SELECT m.machine_code AS machineCode, m.machine_name AS machineName,
            COUNT(*) AS events,
            ROUND(SUM(TIMESTAMPDIFF(SECOND, dl.started_at, IFNULL(dl.ended_at, NOW()))) / 60) AS minutes
       FROM downtime_logs dl
       JOIN machines m ON m.id = dl.machine_id
      WHERE dl.started_at >= CURDATE() - INTERVAL :back DAY
      GROUP BY m.id, m.machine_code, m.machine_name
      ORDER BY minutes DESC
      LIMIT 10`,
    { back: days - 1 }
  );
  return rows.map((r) => ({ ...r, events: Number(r.events), minutes: Number(r.minutes) || 0 }));
}

async function openDowntimes() {
  const [rows] = await pool.query(
    `SELECT m.machine_code AS machineCode, m.machine_name AS machineName, r.reason_name AS reason,
            dl.started_at AS startedAt,
            TIMESTAMPDIFF(MINUTE, dl.started_at, NOW()) AS minutesSoFar
       FROM downtime_logs dl
       JOIN machines m ON m.id = dl.machine_id
       JOIN downtime_reasons r ON r.id = dl.reason_id
      WHERE dl.ended_at IS NULL
      ORDER BY dl.started_at`
  );
  return rows.map((r) => ({ ...r, minutesSoFar: Number(r.minutesSoFar) || 0 }));
}

async function planningStatus(days) {
  // Aggregated in JS so produced weight uses the same kg formula as the rest of the app
  // (utils/producedWeight.js) - quantity is planned kg, produced_qty is a sheets/slits count.
  const [rows] = await pool.query(
    `SELECT mp.machine_id, mp.quantity, mp.produced_qty, mp.production_status,
            mp.thick, mp.width, mp.length, mp.coil_wt, mp.coil_size,
            m.machine_code, m.machine_name, m.machine_type
       FROM machine_planning mp
       LEFT JOIN machines m ON m.id = mp.machine_id
      WHERE mp.schedule_date BETWEEN CURDATE() - INTERVAL :back DAY AND CURDATE()`,
    { back: days - 1 }
  );
  const [[backlog]] = await pool.query(
    `SELECT COUNT(*) AS unassignedLines, ROUND(IFNULL(SUM(quantity), 0), 2) AS unassignedQty
       FROM machine_planning
      WHERE machine_id IS NULL AND production_status <> 'COMPLETED'`
  );

  const round2 = (n) => Math.round(n * 100) / 100;
  const totals = { totalLines: 0, notStarted: 0, running: 0, completed: 0, unassigned: 0, plannedKg: 0, producedKg: 0 };
  const machines = new Map();
  for (const r of rows) {
    const planned = Number(r.quantity) || 0;
    const produced = computeProducedWeight(r) || 0;
    totals.totalLines += 1;
    if (r.production_status === 'NOT_STARTED') totals.notStarted += 1;
    else if (r.production_status === 'RUNNING') totals.running += 1;
    else if (r.production_status === 'COMPLETED') totals.completed += 1;
    totals.plannedKg += planned;
    totals.producedKg += produced;
    if (!r.machine_id) {
      totals.unassigned += 1;
      continue;
    }
    const m = machines.get(r.machine_id) || { machineCode: r.machine_code, machineName: r.machine_name, lines: 0, completed: 0, plannedKg: 0, producedKg: 0 };
    m.lines += 1;
    if (r.production_status === 'COMPLETED') m.completed += 1;
    m.plannedKg += planned;
    m.producedKg += produced;
    machines.set(r.machine_id, m);
  }
  totals.plannedKg = round2(totals.plannedKg);
  totals.producedKg = round2(totals.producedKg);
  const byMachine = [...machines.values()]
    .map((m) => ({ ...m, plannedKg: round2(m.plannedKg), producedKg: round2(m.producedKg) }))
    .sort((a, b) => b.plannedKg - a.plannedKg)
    .slice(0, 10);

  return {
    totals,
    byMachine,
    backlog: { unassignedLines: Number(backlog.unassignedLines) || 0, unassignedKg: Number(backlog.unassignedQty) || 0 },
  };
}

async function qualityStatus(days) {
  const [byStatus] = await pool.query(
    `SELECT status, COUNT(*) AS count
       FROM quality_inspections
      WHERE inspection_datetime >= CURDATE() - INTERVAL :back DAY
      GROUP BY status`,
    { back: days - 1 }
  );
  const [[qty]] = await pool.query(
    `SELECT ROUND(IFNULL(SUM(quantity_accepted), 0), 2) AS accepted,
            ROUND(IFNULL(SUM(quantity_rejected), 0), 2) AS rejected,
            ROUND(IFNULL(SUM(quantity_rework), 0), 2) AS rework
       FROM quality_inspections
      WHERE inspection_datetime >= CURDATE() - INTERVAL :back DAY`,
    { back: days - 1 }
  );
  const [[pending]] = await pool.query(
    `SELECT COUNT(*) AS pending FROM quality_inspections WHERE status IN ('UNDER_INSPECTION', 'HOLD')`
  );
  return {
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, Number(r.count)])),
    accepted: Number(qty.accepted) || 0,
    rejected: Number(qty.rejected) || 0,
    rework: Number(qty.rework) || 0,
    pendingNow: Number(pending.pending) || 0,
  };
}

async function inventoryStatus() {
  const [[totals]] = await pool.query(
    `SELECT COUNT(DISTINCT item_code) AS items,
            ROUND(IFNULL(SUM(available_qty), 0), 2) AS available,
            ROUND(IFNULL(SUM(reserved_qty), 0), 2) AS reserved,
            ROUND(IFNULL(SUM(hold_qty), 0), 2) AS hold
       FROM finished_goods_inventory`
  );
  const [topItems] = await pool.query(
    `SELECT item_code AS itemCode, ROUND(SUM(available_qty), 2) AS available
       FROM finished_goods_inventory
      GROUP BY item_code
     HAVING available > 0
      ORDER BY available DESC
      LIMIT 5`
  );
  return {
    items: Number(totals.items) || 0,
    availableKg: Number(totals.available) || 0,
    reservedKg: Number(totals.reserved) || 0,
    holdKg: Number(totals.hold) || 0,
    topItems: topItems.map((r) => ({ itemCode: r.itemCode, availableKg: Number(r.available) || 0 })),
  };
}

module.exports = {
  downtimeByReason,
  downtimeByMachine,
  openDowntimes,
  planningStatus,
  qualityStatus,
  inventoryStatus,
};
