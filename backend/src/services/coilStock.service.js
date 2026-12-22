const { withTransaction } = require('../config/database');
const coilRepository = require('../repositories/coil.repository');
const warehouseRepository = require('../repositories/warehouse.repository');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { computeProducedWeight } = require('../utils/producedWeight');

// ---------------------------------------------------------------------------------------------
// Raw material (coil) stock & consumption.
//
// * Mapping: when an operator saves Coil Info on a line, the coil is looked up by Coil No; a new
//   coil is created with the entered Coil Wt as its Opening Stock, an existing coil is reused as is
//   (a different weight typed on a later line is kept on that line only, for reference).
// * Consumption: syncLineConsumption(lineId) compares what the line SHOULD have consumed - its
//   Produced Weight (kg) when Completed, otherwise 0 - with what the ledger already holds for that
//   line, and books only the difference. That makes it idempotent (no double deduction), handles
//   produced-quantity corrections, a Completed line being reopened, and a coil being changed on a
//   line (the old coil gets its weight back). It runs after every Produced Qty save, machine
//   reading, Reset and Coil Info change, and powers the one-time backfill script.
// * Stock never goes below 0: weight beyond the remaining stock is booked as shortage and the coil
//   is flagged Over-consumed.
// ---------------------------------------------------------------------------------------------

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const remainingOf = (coil) => round2(Number(coil.opening_weight) + Number(coil.additional_weight) - Number(coil.consumed_weight));
const normalizeCoilNo = (v) =>
  String(v ?? '')
    .trim()
    .toUpperCase();

/** Ensures the coil exists (creating it with its opening stock) and returns it - inside `connection`. */
async function ensureCoil({ coilNo, grade, coilSize, coilWt, division, lineId, userId, at }, connection) {
  let coil = await coilRepository.findByCoilNo(coilNo, connection, { forUpdate: true });
  const weight = round2(coilWt);
  if (!coil) {
    let id;
    try {
      id = await coilRepository.create(
        { coilNo, grade, coilSize, division, openingWeight: weight > 0 ? weight : 0, lineId, receivedAt: at, userId },
        connection
      );
    } catch (err) {
      // Another request created the same coil a moment ago - reuse it.
      if (err.code !== 'ER_DUP_ENTRY') throw err;
      coil = await coilRepository.findByCoilNo(coilNo, connection, { forUpdate: true });
    }
    if (id) {
      if (weight > 0) {
        await coilRepository.insertTransaction(
          {
            coilId: id,
            lineId,
            type: 'OPENING',
            requested: 0,
            stockChange: weight,
            balanceAfter: weight,
            remarks: 'Opening stock (first Coil Wt entered)',
            userId,
            at,
          },
          connection
        );
      }
      return coilRepository.findById(id, connection, { forUpdate: true });
    }
  }
  // Existing coil: keep its stock record. Only a coil that never had an opening weight picks one up.
  if (Number(coil.opening_weight) === 0 && weight > 0 && !(await coilRepository.hasOpening(coil.id, connection))) {
    await coilRepository.setOpening(coil.id, weight, connection);
    const balance = round2(weight + Number(coil.additional_weight) - Number(coil.consumed_weight));
    await coilRepository.insertTransaction(
      {
        coilId: coil.id,
        lineId,
        type: 'OPENING',
        stockChange: weight,
        balanceAfter: balance,
        remarks: 'Opening stock (first Coil Wt entered)',
        userId,
        at,
      },
      connection
    );
  }
  await coilRepository.fillMissingDetails(coil.id, { grade, coilSize }, connection);
  return coilRepository.findById(coil.id, connection, { forUpdate: true });
}

/** Links a line to the coil in its Coil Info (creating the coil if new), or unlinks it when the
 * Coil No was cleared. Called after the operator saves Coil Info. */
async function mapCoilToLine(line, { coilNo, grade, coilSize, coilWt }, userId) {
  const no = normalizeCoilNo(coilNo);
  if (!no) {
    await coilRepository.setLineCoil(line.id, null);
    return null;
  }
  const coil = await withTransaction((conn) =>
    ensureCoil({ coilNo: no, grade, coilSize, coilWt, division: line.division, lineId: line.id, userId }, conn)
  );
  await coilRepository.setLineCoil(line.id, coil.id);
  return coil;
}

async function consume(coilId, amount, { lineId, remarks, userId, at }, connection) {
  const coil = await coilRepository.findById(coilId, connection, { forUpdate: true });
  const remaining = remainingOf(coil);
  const applied = round2(Math.min(amount, Math.max(0, remaining)));
  const shortage = round2(amount - applied);
  await coilRepository.addTotals(coilId, { consumed: applied, shortage }, connection);
  const entry = {
    coilId,
    lineId,
    type: 'CONSUMPTION',
    requested: amount,
    stockChange: -applied,
    shortageChange: shortage,
    balanceAfter: round2(remaining - applied),
    remarks,
    userId,
    at,
  };
  // Machine readings arrive every few sheets: while nothing else has touched this coil since, fold
  // them into the line's running entry instead of writing one ledger row per reading. Operator
  // saves (with a user) always get their own row, so corrections stay visible in the ledger.
  const last = userId ? null : await coilRepository.findLatestTransaction(coilId, connection);
  if (last && last.txn_type === 'CONSUMPTION' && Number(last.machine_planning_id) === Number(lineId) && last.created_by == null) {
    const shortageTotal = round2(Number(last.shortage_change) + shortage);
    entry.remarks = shortageTotal > 0 ? `${remarks} - ${shortageTotal} kg beyond available stock` : remarks;
    await coilRepository.extendTransaction(last.id, entry, connection);
    return;
  }
  if (shortage > 0) entry.remarks = `${remarks} - ${shortage} kg beyond available stock`;
  await coilRepository.insertTransaction(entry, connection);
}

/** Gives back `amount` of a line's consumption - shortage first, then real stock. */
async function reverse(coilId, amount, booked, { lineId, remarks, userId, at }, connection) {
  const coil = await coilRepository.findById(coilId, connection, { forUpdate: true });
  const fromShortage = round2(Math.min(amount, Math.max(0, booked.shortage)));
  const fromStock = round2(Math.min(amount - fromShortage, Math.max(0, booked.applied)));
  await coilRepository.addTotals(coilId, { consumed: -fromStock, shortage: -fromShortage }, connection);
  await coilRepository.insertTransaction(
    {
      coilId,
      lineId,
      type: 'REVERSAL',
      requested: -amount,
      stockChange: fromStock,
      shortageChange: -fromShortage,
      balanceAfter: round2(remainingOf(coil) + fromStock),
      remarks,
      userId,
      at,
    },
    connection
  );
}

/**
 * Brings one line's coil consumption in line with its current state. Idempotent - safe to call any
 * number of times. Returns a short summary of what was booked (empty when nothing changed).
 */
async function syncLineConsumption(lineId, { userId = null, at = null } = {}) {
  return withTransaction(async (conn) => {
    const line = await coilRepository.findLineForSync(lineId, conn);
    if (!line) return [];
    const completed = line.production_status === 'COMPLETED';
    const desiredCoil = line.coil_id || null;
    // Live consumption: a line draws its produced weight from its coil as it produces (running,
    // stopped or completed), so every line sharing a coil is reflected straight away. A reset
    // (produced back to 0) gives it all back.
    const desired = desiredCoil ? round2(computeProducedWeight(line) || 0) : 0;
    const booked = await coilRepository.lineConsumption(lineId, conn);
    const label = `Order ${line.line_order_no} · ${line.item_code}`;
    const done = [];

    // Consumption booked against a coil this line no longer uses goes back to that coil.
    for (const b of booked) {
      if (b.coilId === desiredCoil || round2(b.requested) <= 0) continue;
      await reverse(b.coilId, round2(b.requested), b, { lineId, remarks: `${label} - coil changed on the line`, userId, at }, conn);
      done.push({ coilId: b.coilId, change: -round2(b.requested) });
    }

    if (desiredCoil) {
      const current = booked.find((b) => b.coilId === desiredCoil) || { requested: 0, applied: 0, shortage: 0 };
      const delta = round2(desired - current.requested);
      if (delta >= 0.01) {
        const remarks = userId
          ? `${label} - produced qty saved (+${delta} kg)${completed ? ' · completed' : ''}`
          : `${label} - ${completed ? 'completed' : 'in production'}`;
        await consume(desiredCoil, delta, { lineId, remarks, userId, at }, conn);
        done.push({ coilId: desiredCoil, change: delta });
      } else if (delta <= -0.01) {
        const remarks = desired > 0 ? `${label} - produced weight corrected (${delta} kg)` : `${label} - production reset`;
        await reverse(desiredCoil, -delta, current, { lineId, remarks, userId, at }, conn);
        done.push({ coilId: desiredCoil, change: delta });
      }
    }
    return done;
  });
}

/** Wrapper for production call sites: coil bookkeeping must never break a production save. */
async function syncLineConsumptionSafe(lineId, opts) {
  try {
    return await syncLineConsumption(lineId, opts);
  } catch (err) {
    logger.error('Coil consumption sync failed (run scripts/buildCoilStock.js to reconcile)', { lineId, error: err.message });
    return [];
  }
}

/** Additional stock for a coil, booked from the Coil Consumption report. */
async function addAdditionalStock(coilId, { weight, remarks }, userId) {
  const w = round2(weight);
  if (!(w > 0)) throw ApiError.badRequest('Additional weight must be greater than zero');
  if (!String(remarks || '').trim()) throw ApiError.badRequest('A reason is required to add stock');
  return withTransaction(async (conn) => {
    const coil = await coilRepository.findById(coilId, conn, { forUpdate: true });
    if (!coil) throw ApiError.notFound('Coil not found');
    await coilRepository.addTotals(coilId, { additional: w }, conn);
    await coilRepository.insertTransaction(
      { coilId, type: 'ADDITIONAL', stockChange: w, balanceAfter: round2(remainingOf(coil) + w), remarks: String(remarks).trim(), userId },
      conn
    );
    return coilRepository.findById(coilId, conn);
  });
}

/** Sets (or clears, with null) the warehouse location a coil is stored at. */
async function setCoilLocation(coilId, locationId) {
  const coil = await coilRepository.findById(coilId);
  if (!coil) throw ApiError.notFound('Coil not found');
  let id = null;
  if (locationId !== null && locationId !== undefined && locationId !== '') {
    id = Number(locationId);
    if (!Number.isInteger(id) || id <= 0) throw ApiError.badRequest('Invalid location');
    const location = await warehouseRepository.findLocationById(id);
    if (!location || !location.is_active) throw ApiError.badRequest('Location not found or inactive');
  }
  await coilRepository.setLocation(coilId, id);
}

module.exports = {
  normalizeCoilNo,
  setCoilLocation,
  ensureCoil,
  mapCoilToLine,
  syncLineConsumption,
  syncLineConsumptionSafe,
  addAdditionalStock,
  remainingOf,
};
