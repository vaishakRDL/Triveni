/**
 * Demo data for the Production Dashboard / Machine Insights screens.
 *
 *   node src/db/seeds/demoDashboard.js          -> removes any previous demo data, then inserts fresh
 *   node src/db/seeds/demoDashboard.js --clean  -> removes demo data only
 *
 * Seeds the last DAYS days (plus today, up to "now") for every active machine: production orders
 * (order_no 'DEMO-...'), two completed production runs per machine per shift with setup/downtime
 * gaps between them, today's hourly produced_qty audit trail, a live RUNNING row / open downtime,
 * and a few unassigned rows so "unplanned quantity" / "pending planning" have something to show.
 *
 * Every demo row is identifiable: production orders by the 'DEMO-' prefix (machine_planning rows
 * cascade), audit rows by remarks = MARKER, and downtime_logs by the id list stored in the
 * MARKER audit row (downtime_logs has no free-text column to tag).
 */
require('dotenv').config();
const { pool } = require('../../config/database');

const DAYS = 30;
const MARKER = 'DEMO_DASHBOARD_SEED';
const ORDER_PREFIX = 'DEMO-';
const CUSTOMERS = ['SG MART (JW)', 'JSW STEEL', 'TATA BLUESCOPE', 'ARCELOR NIPPON'];
const ITEMS = [
  // coilSize is the operator-typed Coil Info text; thick/width/length are the line item's dimensions.
  { code: 'CR', thick: 1.2, width: 1250, length: null, coilSize: '1.2X1250XC', division: 'SSD' },
  { code: 'HR', thick: 2.0, width: 1250, length: null, coilSize: '2.0X1250XC', division: 'SSD' },
  { code: 'PPGL', thick: 0.4, width: 1220, length: 612, coilSize: '0.4X1220X612', division: 'SSD' },
  { code: 'GP', thick: 0.8, width: 1219, length: null, coilSize: '0.8X1219XC', division: 'CSD' },
];
const OPERATORS = ['KRISHANA', 'RAMESH', 'SURESH', 'ANIL'];
const BREAKDOWN_REASONS = ['Machine Breakdown', 'Material Shortage', 'Quality Issue', 'Power Outage', 'Planned Maintenance', 'Other'];

// Deterministic PRNG so re-running produces the same-looking dataset.
let seed = 20260925;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtDt = (d) => `${fmtDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const addMin = (d, m) => new Date(d.getTime() + m * 60000);

async function clean(conn) {
  const [[markerRow]] = await conn.query(
    `SELECT new_value FROM audit_logs WHERE module = 'demo_seed' AND remarks = :MARKER ORDER BY id DESC LIMIT 1`,
    { MARKER }
  );
  const downtimeIds = markerRow ? JSON.parse(markerRow.new_value).downtimeIds || [] : [];
  if (downtimeIds.length) await conn.query(`DELETE FROM downtime_logs WHERE id IN (:downtimeIds)`, { downtimeIds });
  const [orders] = await conn.query(`DELETE FROM production_order WHERE order_no LIKE :p`, { p: `${ORDER_PREFIX}%` });
  const [audits] = await conn.query(`DELETE FROM audit_logs WHERE remarks = :MARKER`, { MARKER });
  console.log(`Removed ${orders.affectedRows} demo orders (rows cascade), ${downtimeIds.length} downtime logs, ${audits.affectedRows} audit rows`);
}

async function seedData(conn) {
  const [machines] = await conn.query(`SELECT id, machine_code, production_rate FROM machines WHERE is_active = 1 ORDER BY id`);
  const [shifts] = await conn.query(`SELECT id, shift_code, start_time FROM shifts WHERE is_active = 1 ORDER BY start_time`);
  const [reasons] = await conn.query(`SELECT id, reason_name FROM downtime_reasons`);
  const [[admin]] = await conn.query(`SELECT id FROM users ORDER BY id LIMIT 1`);
  if (!machines.length || !shifts.length) throw new Error('Need at least one active machine and one active shift');
  const reasonId = (name) => (reasons.find((r) => r.reason_name === name) || reasons[0]).id;
  const setupReasonId = reasonId('Changeover / Setup');

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let [[{ last_priority: priority }]] = await conn.query(`SELECT last_priority FROM production_order_priority_sequence WHERE id = 1`);

  const downtimeIds = [];
  const stats = { orders: 0, rows: 0, downtime: 0, audit: 0 };

  async function insertOrder(orderNo, orderDate, status, createdAt) {
    priority += 1;
    const [res] = await conn.query(
      `INSERT INTO production_order (order_no, order_date, priority, source_file_name, status, created_by, created_at)
       VALUES (:orderNo, :orderDate, :priority, 'demo-seed.xlsx', :status, :createdBy, :createdAt)`,
      { orderNo, orderDate, priority, status, createdBy: admin?.id ?? null, createdAt }
    );
    stats.orders += 1;
    return res.insertId;
  }

  async function insertRow(r) {
    const item = pick(ITEMS);
    const [res] = await conn.query(
      `INSERT INTO machine_planning
         (order_id, customer_name, priority, item_code, division, thick, width, length, lot_no, source_order_no, quantity, produced_qty,
          production_status, production_start_at, production_end_at, coil_no, grade, coil_size, coil_wt,
          schedule_date, shift_id, machine_id, operator_name, created_at, updated_at)
       VALUES (:orderId, :customer, :prio, :itemCode, :division, :thick, :width, :length, :lotNo, :sourceOrderNo, :quantity, :producedQty,
          :status, :startAt, :endAt, :coilNo, 'IS2062', :coilSize, :coilWt,
          :scheduleDate, :shiftId, :machineId, :operator, :createdAt, :updatedAt)`,
      {
        orderId: r.orderId,
        customer: pick(CUSTOMERS),
        prio: pick(['P1', 'P2', 'P3']),
        itemCode: item.code,
        division: item.division,
        thick: item.thick,
        width: item.width,
        length: item.length,
        coilSize: item.coilSize,
        lotNo: `L-${randInt(10, 99)}`,
        sourceOrderNo: r.sourceOrderNo,
        quantity: r.quantity,
        producedQty: r.producedQty ?? 0,
        status: r.status ?? 'NOT_STARTED',
        startAt: r.startAt ? fmtDt(r.startAt) : null,
        endAt: r.endAt ? fmtDt(r.endAt) : null,
        coilNo: r.startAt ? `C${randInt(10000, 99999)}` : null,
        coilWt: r.startAt ? randInt(4000, 12000) : null,
        scheduleDate: r.scheduleDate ?? null,
        shiftId: r.shiftId ?? null,
        machineId: r.machineId ?? null,
        operator: r.machineId ? pick(OPERATORS) : null,
        createdAt: r.createdAt,
        updatedAt: fmtDt(r.endAt || r.startAt || new Date(r.createdAt)),
      }
    );
    stats.rows += 1;
    return res.insertId;
  }

  async function insertDowntime(machineId, rid, start, end) {
    const [res] = await conn.query(
      `INSERT INTO downtime_logs (machine_id, reason_id, started_at, ended_at, started_by, ended_by, created_at, updated_at)
       VALUES (:machineId, :rid, :start, :end, :uid, :endUid, :start, :updated)`,
      {
        machineId,
        rid,
        start: fmtDt(start),
        end: end ? fmtDt(end) : null,
        uid: admin?.id ?? null,
        endUid: end ? admin?.id ?? null : null,
        updated: fmtDt(end || start),
      }
    );
    downtimeIds.push(res.insertId);
    stats.downtime += 1;
  }

  // Writes an hourly produced_qty trail (the source of the "today" hourly production chart).
  async function insertQtyTrail(rowId, start, end, finalQty, finalStatus) {
    let prev = 0;
    let t = addMin(start, randInt(20, 50));
    while (t < end) {
      const frac = (t - start) / (end - start);
      const qty = Math.round(finalQty * frac);
      if (qty > prev) {
        await insertAudit(rowId, t, { produced_qty: prev.toFixed(2), production_status: 'RUNNING' }, { produced_qty: qty.toFixed(2), production_status: 'RUNNING' });
        prev = qty;
      }
      t = addMin(t, randInt(40, 70));
    }
    if (finalStatus === 'COMPLETED' && finalQty > prev) {
      await insertAudit(rowId, end, { produced_qty: prev.toFixed(2), production_status: 'RUNNING' }, { produced_qty: finalQty.toFixed(2), production_status: 'COMPLETED' });
    }
  }

  async function insertAudit(rowId, at, oldValue, newValue) {
    await conn.query(
      `INSERT INTO audit_logs (user_id, action, module, record_id, old_value, new_value, remarks, created_at)
       VALUES (NULL, 'UPDATE', 'machine_planning', :rowId, :oldValue, :newValue, :MARKER, :at)`,
      { rowId: String(rowId), oldValue: JSON.stringify(oldValue), newValue: JSON.stringify(newValue), MARKER, at: fmtDt(at) }
    );
    stats.audit += 1;
  }

  const producedFor = (machine, minutes, perf) => Math.max(1, Math.round((Number(machine.production_rate) || 40) * (minutes / 60) * perf));

  // ---- Past days + today --------------------------------------------------------------------
  for (let dayOffset = DAYS; dayOffset >= 0; dayOffset--) {
    const day = new Date(today.getTime() - dayOffset * 86400000);
    const dateStr = fmtDate(day);
    const isToday = dayOffset === 0;
    const orderNo = `${ORDER_PREFIX}${dateStr.replace(/-/g, '')}`;
    const orderId = await insertOrder(orderNo, dateStr, 'Assigned', `${dateStr} 05:30:00`);
    let orderRows = 0;
    let orderQty = 0;

    for (const shift of shifts) {
      const [h, m] = shift.start_time.split(':').map(Number);
      const shiftStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
      const shiftEnd = addMin(shiftStart, 480);
      if (shiftStart > now) {
        // Future shift today: planned (NOT_STARTED) rows only, so the target is visible.
        for (const machine of machines) {
          const qty = producedFor(machine, 420, 1);
          await insertRow({ orderId, sourceOrderNo: orderNo, quantity: qty, scheduleDate: dateStr, shiftId: shift.id, machineId: machine.id, createdAt: `${dateStr} 05:30:00` });
          orderRows += 1;
          orderQty += qty;
        }
        continue;
      }

      for (const machine of machines) {
        // Timeline: setup -> run 1 -> (downtime) -> run 2, all inside the shift.
        const setupStart = addMin(shiftStart, randInt(2, 8));
        const setupEnd = addMin(setupStart, randInt(8, 20));
        const run1Start = addMin(setupEnd, randInt(1, 5));
        const run1End = addMin(run1Start, randInt(150, 200));
        const hasBreakdown = rand() < 0.55;
        const downStart = addMin(run1End, randInt(2, 10));
        const downEnd = addMin(downStart, hasBreakdown ? randInt(10, 55) : 0);
        const run2Start = addMin(hasBreakdown ? downEnd : run1End, randInt(3, 15));
        const run2End = addMin(shiftEnd, -randInt(5, 30));
        const segments = [
          { start: run1Start, end: run1End },
          { start: run2Start, end: run2End },
        ];

        if (setupStart < now) await insertDowntime(machine.id, setupReasonId, setupStart, setupEnd < now ? setupEnd : null);
        if (hasBreakdown && downStart < now) {
          // Leave one breakdown open on the last machine if it's happening right now.
          await insertDowntime(machine.id, reasonId(pick(BREAKDOWN_REASONS)), downStart, downEnd < now ? downEnd : null);
        }

        for (const seg of segments) {
          const perf = 0.72 + rand() * 0.25;
          const plannedMin = (seg.end - seg.start) / 60000;
          const quantity = producedFor(machine, plannedMin, 1);
          const base = { orderId, sourceOrderNo: orderNo, quantity, scheduleDate: dateStr, shiftId: shift.id, machineId: machine.id, createdAt: `${dateStr} 05:30:00` };

          if (seg.start >= now || (hasBreakdown && downStart < now && downEnd >= now && seg === segments[1])) {
            // Not reached yet (or blocked by an open breakdown): planned only.
            await insertRow(base);
          } else if (seg.end <= now) {
            const produced = Math.min(quantity, producedFor(machine, plannedMin, perf));
            const id = await insertRow({ ...base, producedQty: produced, status: 'COMPLETED', startAt: seg.start, endAt: seg.end });
            if (isToday) await insertQtyTrail(id, seg.start, seg.end, produced, 'COMPLETED');
          } else {
            // In progress right now.
            const produced = producedFor(machine, (now - seg.start) / 60000, perf);
            const id = await insertRow({ ...base, producedQty: produced, status: 'RUNNING', startAt: seg.start });
            await insertQtyTrail(id, seg.start, now, produced, 'RUNNING');
          }
          orderRows += 1;
          orderQty += quantity;
        }
      }
    }
    await conn.query(`UPDATE production_order SET total_rows = :orderRows, total_quantity = :orderQty WHERE id = :orderId`, { orderRows, orderQty, orderId });
  }

  // ---- Orders still waiting to be planned ---------------------------------------------------
  const todayStr = fmtDate(today);
  const pending = [
    { suffix: 'PENDING-1', status: 'Imported', assigned: 0, rows: 4 },
    { suffix: 'PENDING-2', status: 'Imported', assigned: 0, rows: 3 },
    { suffix: 'PARTIAL-1', status: 'Assigning', assigned: 2, rows: 5 },
  ];
  for (const p of pending) {
    const orderNo = `${ORDER_PREFIX}${p.suffix}`;
    const orderId = await insertOrder(orderNo, todayStr, p.status, fmtDt(addMin(now, -randInt(30, 120))));
    let qtyTotal = 0;
    for (let i = 0; i < p.rows; i++) {
      const qty = randInt(80, 400);
      const assigned = i < p.assigned;
      const tomorrow = fmtDate(new Date(today.getTime() + 86400000));
      await insertRow({
        orderId,
        sourceOrderNo: orderNo,
        quantity: qty,
        machineId: assigned ? machines[i % machines.length].id : null,
        scheduleDate: assigned ? tomorrow : null,
        shiftId: assigned ? shifts[0].id : null,
        createdAt: fmtDt(now),
      });
      qtyTotal += qty;
    }
    await conn.query(`UPDATE production_order SET total_rows = :rows, total_quantity = :qtyTotal WHERE id = :orderId`, { rows: p.rows, qtyTotal, orderId });
  }

  await conn.query(`UPDATE production_order_priority_sequence SET last_priority = GREATEST(last_priority, :priority) WHERE id = 1`, { priority });
  await conn.query(
    `INSERT INTO audit_logs (user_id, action, module, record_id, new_value, remarks) VALUES (NULL, 'CREATE', 'demo_seed', NULL, :v, :MARKER)`,
    { v: JSON.stringify({ downtimeIds }), MARKER }
  );
  console.log(
    `Inserted ${stats.orders} orders, ${stats.rows} machine_planning rows, ${stats.downtime} downtime logs, ${stats.audit} audit trail rows ` +
      `for machines ${machines.map((m) => m.machine_code).join(', ')}`
  );
}

(async () => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await clean(conn);
    if (!process.argv.includes('--clean')) await seedData(conn);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    console.error(err);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
})();
