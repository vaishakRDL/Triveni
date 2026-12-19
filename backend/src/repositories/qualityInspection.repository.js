const { pool } = require('../config/database');
const { withProducedWeight, withInspectionWeight } = require('../utils/producedWeight');

const BASE_SELECT = `
  SELECT qi.*, m.machine_code, m.machine_name, m.machine_type, s.shift_name, u.full_name AS inspector_full_name,
         ru.full_name AS released_by_name
  FROM quality_inspections qi
  JOIN machines m ON m.id = qi.machine_id
  LEFT JOIN shifts s ON s.id = qi.shift_id
  LEFT JOIN users u ON u.id = qi.inspector_id
  LEFT JOIN users ru ON ru.id = qi.released_by
`;

// Shared by findPendingInspectionQueue's WHERE and its SELECTed needs_fpi/needs_lpi flags - a
// lot "needs FPI" once it has started (regardless of produced_qty - FPI happens right after
// setup, before the bulk run) and has no FPI row yet, or one sitting in REWORK_REQUIRED/HOLD
// awaiting the inspector to come back to it. "needs LPI" is the same idea at the opposite end -
// fully produced, no (or reopenable) LPI row. Both are soft gates only; nothing here blocks
// Start/Stop/Resume/Reset on the lot itself.
const NEEDS_FPI_SQL = `(mp.production_start_at IS NOT NULL AND (fpi_qi.id IS NULL OR fpi_qi.status IN ('REWORK_REQUIRED', 'HOLD')))`;
// "Fully produced" = the row is COMPLETED - completion is decided by Produced Weight reaching the
// planned Qty (utils/producedWeight.js#reachesPlannedQty), so comparing produced_qty (sheets/slits)
// against quantity (kg) directly here would no longer mean anything.
const NEEDS_LPI_SQL = `(mp.production_status = 'COMPLETED' AND (lpi_qi.id IS NULL OR lpi_qi.status IN ('REWORK_REQUIRED', 'HOLD')))`;

/**
 * The unified "Inspection" tab's queue: one row per lot that needs EITHER a First Piece or a
 * Last Piece inspection (or both - rare, but possible if production raced ahead between the lot
 * starting and now). Replaces the old separate findPendingFpiLots/findPendingLpiLots - merging
 * two independently-paginated lists client-side doesn't work once pagination/search are real
 * (a lot could land on FPI page 2 but LPI page 1), so the union + pagination + search now all
 * happen in one query instead. lot_no has no uniqueness constraint anywhere in this app, so
 * machine_planning.id (not lot_no) is the join key.
 */
async function findPendingInspectionQueue({ search, page = 1, pageSize = 25 } = {}) {
  const conditions = ['mp.machine_id IS NOT NULL', `(${NEEDS_FPI_SQL} OR ${NEEDS_LPI_SQL})`];
  const params = {};
  if (search) {
    conditions.push(`(
      COALESCE(mp.source_order_no, po.order_no) LIKE :search OR
      mp.lot_no LIKE :search OR
      mp.coil_no LIKE :search OR
      mp.item_code LIKE :search OR
      mp.customer_name LIKE :search OR
      m.machine_code LIKE :search OR
      m.machine_name LIKE :search
    )`);
    params.search = `%${search}%`;
  }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const limit = Number(pageSize);
  const offset = (Number(page) - 1) * limit;

  const fromJoin = `
    FROM machine_planning mp
    JOIN production_order po ON po.id = mp.order_id
    JOIN machines m ON m.id = mp.machine_id
    LEFT JOIN quality_inspections fpi_qi ON fpi_qi.machine_planning_id = mp.id AND fpi_qi.stage = 'FPI'
    LEFT JOIN quality_inspections lpi_qi ON lpi_qi.machine_planning_id = mp.id AND lpi_qi.stage = 'LPI'
  `;

  const [rows] = await pool.query(
    `SELECT mp.id AS machine_planning_id, COALESCE(mp.source_order_no, po.order_no) AS order_no,
            mp.lot_no, mp.coil_no, mp.item_code, mp.customer_name, mp.thick, mp.width, mp.length, mp.coil_size, mp.coil_wt,
            mp.quantity, mp.produced_qty, mp.machine_id, m.machine_code, m.machine_name, m.machine_type,
            ${NEEDS_FPI_SQL} AS needs_fpi,
            fpi_qi.id AS fpi_inspection_id,
            CASE WHEN fpi_qi.id IS NULL THEN 'NEW' ELSE fpi_qi.status END AS fpi_pending_reason,
            ${NEEDS_LPI_SQL} AS needs_lpi,
            lpi_qi.id AS lpi_inspection_id,
            CASE WHEN lpi_qi.id IS NULL THEN 'NEW' ELSE lpi_qi.status END AS lpi_pending_reason
     ${fromJoin}
     ${where}
     ORDER BY mp.id DESC
     LIMIT :limit OFFSET :offset`,
    { ...params, limit, offset }
  );
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${fromJoin} ${where}`, params);
  return { rows: withProducedWeight(rows), total, page: Number(page), pageSize: limit };
}

/** Grand totals for the queue's KPI tiles - deliberately unfiltered by search/page, so they read
 * as "how many lots need this right now" rather than "how many match the current search". */
async function countPendingInspections() {
  const [[row]] = await pool.query(
    `SELECT SUM(${NEEDS_FPI_SQL}) AS fpi_count, SUM(${NEEDS_LPI_SQL}) AS lpi_count
     FROM machine_planning mp
     JOIN production_order po ON po.id = mp.order_id
     JOIN machines m ON m.id = mp.machine_id
     LEFT JOIN quality_inspections fpi_qi ON fpi_qi.machine_planning_id = mp.id AND fpi_qi.stage = 'FPI'
     LEFT JOIN quality_inspections lpi_qi ON lpi_qi.machine_planning_id = mp.id AND lpi_qi.stage = 'LPI'
     WHERE mp.machine_id IS NOT NULL`
  );
  return { fpiCount: Number(row.fpi_count) || 0, lpiCount: Number(row.lpi_count) || 0 };
}

async function findMachinePlanningRow(machinePlanningId, connection = pool) {
  const [rows] = await connection.query(
    `SELECT mp.*, po.order_no, i.item_name
     FROM machine_planning mp
     JOIN production_order po ON po.id = mp.order_id
     LEFT JOIN items i ON i.item_code = mp.item_code AND i.thick <=> mp.thick AND i.width <=> mp.width AND i.length <=> mp.length
     WHERE mp.id = :machinePlanningId`,
    { machinePlanningId }
  );
  return rows[0] || null;
}

async function findByMachinePlanningIdAndStage(machinePlanningId, stage, connection = pool) {
  const [rows] = await connection.query(`${BASE_SELECT} WHERE qi.machine_planning_id = :machinePlanningId AND qi.stage = :stage`, {
    machinePlanningId,
    stage,
  });
  return withInspectionWeight(rows[0]) || null;
}

/** Keeps the Produced Sheets / Slits on a lot's still-open inspection reports (FPI / LPI that are
 * Under Inspection or on Hold - no decision recorded yet) equal to the lot's latest produced_qty,
 * so the report shows - and the decision is validated against - the current figure rather than
 * the one snapshotted when it was started. Reports that already have a decision keep their
 * recorded quantity. Called whenever produced_qty changes (poDetail.repository) and before an open
 * report is read / decided (qualityInspection.service). Returns the number of reports updated. */
async function syncOpenProducedQty(machinePlanningId, connection = pool) {
  const [result] = await connection.query(
    `UPDATE quality_inspections qi
     JOIN machine_planning mp ON mp.id = qi.machine_planning_id
     SET qi.quantity_produced = mp.produced_qty
     WHERE qi.machine_planning_id = :machinePlanningId
       AND qi.status IN ('UNDER_INSPECTION', 'HOLD')
       AND NOT (qi.quantity_produced <=> mp.produced_qty)`,
    { machinePlanningId }
  );
  return result.affectedRows;
}

async function findById(id, connection = pool) {
  const [rows] = await connection.query(`${BASE_SELECT} WHERE qi.id = :id`, { id });
  return withInspectionWeight(rows[0]) || null;
}

/** Most recent inspection for a machine (or overall, if machineId is null) - used only to source
 * realistic sample data for the report-template builder's live preview, never for anything that
 * affects real records. */
async function findLatestForPreview(machineId) {
  const [rows] = await pool.query(
    machineId
      ? `${BASE_SELECT} WHERE qi.machine_id = :machineId ORDER BY qi.id DESC LIMIT 1`
      : `${BASE_SELECT} ORDER BY qi.id DESC LIMIT 1`,
    machineId ? { machineId } : {}
  );
  return withInspectionWeight(rows[0]) || null;
}

/** Traceability list - full history across every inspection, filterable. Mirrors
 * machine.repository.js's findAll pagination shape. */
async function findAll({ status, stage, machineId, itemCode, customerName, inspectorId, dateFrom, dateTo, page = 1, pageSize = 25 } = {}) {
  const conditions = ['1=1'];
  const params = {};
  if (status) {
    conditions.push('qi.status = :status');
    params.status = status;
  }
  if (stage) {
    conditions.push('qi.stage = :stage');
    params.stage = stage;
  }
  if (machineId) {
    conditions.push('qi.machine_id = :machineId');
    params.machineId = machineId;
  }
  if (itemCode) {
    conditions.push('qi.item_code LIKE :itemCode');
    params.itemCode = `%${itemCode}%`;
  }
  if (customerName) {
    conditions.push('qi.customer_name LIKE :customerName');
    params.customerName = `%${customerName}%`;
  }
  if (inspectorId) {
    conditions.push('qi.inspector_id = :inspectorId');
    params.inspectorId = inspectorId;
  }
  if (dateFrom) {
    conditions.push('qi.inspection_datetime >= :dateFrom');
    params.dateFrom = dateFrom;
  }
  if (dateTo) {
    conditions.push('qi.inspection_datetime <= :dateTo');
    params.dateTo = dateTo;
  }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const limit = Number(pageSize);
  const offset = (Number(page) - 1) * limit;

  const [rows] = await pool.query(
    `${BASE_SELECT} ${where} ORDER BY qi.id DESC LIMIT :limit OFFSET :offset`,
    { ...params, limit, offset }
  );
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM quality_inspections qi ${where}`,
    params
  );
  return { rows: withInspectionWeight(rows), total, page: Number(page), pageSize: limit };
}

async function create(data, connection) {
  const [result] = await connection.query(
    `INSERT INTO quality_inspections
       (inspection_no, machine_planning_id, stage, order_no, lot_no, item_code, thick, width, length, item_name, customer_name, machine_id,
        operator_name, shift_id, quantity_produced, coil_no, grade, coil_size, coil_wt, inspection_plan_id,
        inspection_type, sample_size, inspection_datetime, inspector_id)
     VALUES
       (:inspectionNo, :machinePlanningId, :stage, :orderNo, :lotNo, :itemCode, :thick, :width, :length, :itemName, :customerName, :machineId,
        :operatorName, :shiftId, :quantityProduced, :coilNo, :grade, :coilSize, :coilWt, :inspectionPlanId,
        :inspectionType, :sampleSize, :inspectionDatetime, :inspectorId)`,
    {
      inspectionNo: data.inspectionNo,
      machinePlanningId: data.machinePlanningId,
      stage: data.stage,
      orderNo: data.orderNo,
      lotNo: data.lotNo ?? null,
      itemCode: data.itemCode,
      thick: data.thick ?? null,
      width: data.width ?? null,
      length: data.length ?? null,
      itemName: data.itemName ?? null,
      customerName: data.customerName,
      machineId: data.machineId,
      operatorName: data.operatorName ?? null,
      shiftId: data.shiftId ?? null,
      quantityProduced: data.quantityProduced,
      coilNo: data.coilNo ?? null,
      grade: data.grade ?? null,
      coilSize: data.coilSize ?? null,
      coilWt: data.coilWt ?? null,
      inspectionPlanId: data.inspectionPlanId ?? null,
      inspectionType: data.inspectionType,
      sampleSize: data.sampleSize ?? 1,
      inspectionDatetime: data.inspectionDatetime,
      inspectorId: data.inspectorId ?? null,
    }
  );
  return result.insertId;
}

async function findParameterResults(inspectionId, attemptNo, connection = pool) {
  const [rows] = await connection.query(
    `SELECT * FROM quality_inspection_parameter_results WHERE inspection_id = :inspectionId AND attempt_no = :attemptNo ORDER BY id`,
    { inspectionId, attemptNo }
  );
  return rows;
}

/** Replaces this attempt's parameter results wholesale (delete-then-insert) - simpler than a
 * per-row upsert since the whole set is always submitted together from one form. */
async function replaceParameterResults(inspectionId, attemptNo, results, connection = pool) {
  await connection.query(`DELETE FROM quality_inspection_parameter_results WHERE inspection_id = :inspectionId AND attempt_no = :attemptNo`, {
    inspectionId,
    attemptNo,
  });
  if (!results.length) return;
  const values = results.map((r) => [
    inspectionId,
    attemptNo,
    r.planParameterId ?? null,
    r.parameterName,
    r.parameterCategory,
    r.specification ?? null,
    r.tolerance ?? null,
    r.unitOfMeasure ?? null,
    r.actualValue ?? null,
    r.result ?? null,
    r.remarks ?? null,
  ]);
  await connection.query(
    `INSERT INTO quality_inspection_parameter_results
       (inspection_id, attempt_no, plan_parameter_id, parameter_name, parameter_category, specification, tolerance, unit_of_measure, actual_value, result, remarks)
     VALUES ?`,
    [values]
  );
}

async function findDefects(inspectionId, attemptNo, connection = pool) {
  const [rows] = await connection.query(
    `SELECT qid.*, dc.defect_code, dc.defect_name, dc.category
     FROM quality_inspection_defects qid
     JOIN quality_defect_catalog dc ON dc.id = qid.defect_catalog_id
     WHERE qid.inspection_id = :inspectionId AND qid.attempt_no = :attemptNo
     ORDER BY qid.id`,
    { inspectionId, attemptNo }
  );
  return rows;
}

async function addDefect(inspectionId, attemptNo, data, connection) {
  const [result] = await connection.query(
    `INSERT INTO quality_inspection_defects (inspection_id, attempt_no, defect_catalog_id, quantity_rejected, notes, created_by)
     VALUES (:inspectionId, :attemptNo, :defectCatalogId, :quantityRejected, :notes, :createdBy)`,
    {
      inspectionId,
      attemptNo,
      defectCatalogId: data.defectCatalogId,
      quantityRejected: data.quantityRejected,
      notes: data.notes ?? null,
      createdBy: data.createdBy ?? null,
    }
  );
  return result.insertId;
}

async function findDefectById(id, connection = pool) {
  const [rows] = await connection.query(`SELECT * FROM quality_inspection_defects WHERE id = :id`, { id });
  return rows[0] || null;
}

async function removeDefect(id, connection = pool) {
  await connection.query(`DELETE FROM quality_inspection_defects WHERE id = :id`, { id });
}

async function findStatusHistory(inspectionId, connection = pool) {
  const [rows] = await connection.query(
    `SELECT qish.*, u.full_name AS changed_by_name
     FROM quality_inspection_status_history qish
     LEFT JOIN users u ON u.id = qish.changed_by
     WHERE qish.inspection_id = :inspectionId
     ORDER BY qish.id`,
    { inspectionId }
  );
  return rows;
}

async function insertStatusHistory({ inspectionId, fromStatus, toStatus, changedBy, remarks }, connection) {
  await connection.query(
    `INSERT INTO quality_inspection_status_history (inspection_id, from_status, to_status, changed_by, remarks)
     VALUES (:inspectionId, :fromStatus, :toStatus, :changedBy, :remarks)`,
    { inspectionId, fromStatus: fromStatus ?? null, toStatus, changedBy: changedBy ?? null, remarks: remarks ?? null }
  );
}

async function recordDecision(id, data, connection) {
  await connection.query(
    `UPDATE quality_inspections SET
       status = :status, quantity_accepted = :quantityAccepted, quantity_rework = :quantityRework,
       quantity_rejected = :quantityRejected, rejection_reason = :rejectionReason, root_cause = :rootCause,
       corrective_action = :correctiveAction, preventive_action = :preventiveAction, remarks = :remarks,
       decided_at = :decidedAt
     WHERE id = :id`,
    {
      id,
      // App clock, not the DB's NOW() - shiftWindow() and inspection_datetime are both computed
      // in Node, so OEE's shift bucketing (sumQualityForMachineShift) stays on one clock.
      decidedAt: new Date(),
      status: data.status,
      quantityAccepted: data.quantityAccepted ?? null,
      quantityRework: data.quantityRework ?? null,
      quantityRejected: data.quantityRejected ?? null,
      rejectionReason: data.rejectionReason ?? null,
      rootCause: data.rootCause ?? null,
      correctiveAction: data.correctiveAction ?? null,
      preventiveAction: data.preventiveAction ?? null,
      remarks: data.remarks ?? null,
    }
  );
}

/** Reopens a REWORK_REQUIRED (or HOLD) report for another inspection pass: bumps attempt_no and
 * resets status to UNDER_INSPECTION. The previous attempt's parameter results/defects stay under
 * their own attempt_no, untouched. */
async function reopenForRework(id, nextAttemptNo, connection) {
  await connection.query(`UPDATE quality_inspections SET status = 'UNDER_INSPECTION', attempt_no = :nextAttemptNo WHERE id = :id`, {
    id,
    nextAttemptNo,
  });
}

/** With `queueExternalSync` (the PRODUCED_QTY_API_ENABLED flag is on), also queues the external
 * produced-qty report (ext_sync_status = PENDING) in the same transaction, so a committed release
 * always has its outbound call recorded - see externalProducedQtySync.service.js. With the flag
 * off, ext_sync_status stays NULL: nothing is queued, so switching the flag on later never
 * back-sends releases made while it was off. */
async function markReleased(id, releasedBy, connection, { queueExternalSync = false } = {}) {
  await connection.query(
    `UPDATE quality_inspections
     SET released_to_inventory = 1, released_at = NOW(), released_by = :releasedBy,
         ext_sync_status = IF(:queue, 'PENDING', NULL), ext_sync_attempts = 0, ext_sync_error = NULL
     WHERE id = :id`,
    { id, releasedBy: releasedBy ?? null, queue: queueExternalSync ? 1 : 0 }
  );
}

// A SENDING claim older than this is treated as abandoned (process crashed mid-call) and may be
// claimed again - comfortably longer than any configured request timeout.
const EXT_SYNC_CLAIM_EXPIRY_MINUTES = 5;

/** Atomically claims a released inspection's external sync for one sender. Only one caller can win
 * (a single UPDATE ... WHERE on the current status), so a double-click, the background retry and a
 * manual retry can never post the same report twice; a SENT row is never claimable. Returns true
 * if this caller now owns the attempt. */
async function claimExternalSync(id) {
  const [result] = await pool.query(
    `UPDATE quality_inspections
     SET ext_sync_status = 'SENDING', ext_sync_claimed_at = NOW(), ext_sync_attempts = ext_sync_attempts + 1
     WHERE id = :id AND released_to_inventory = 1
       AND (ext_sync_status IN ('PENDING', 'FAILED')
            OR (ext_sync_status = 'SENDING' AND ext_sync_claimed_at < NOW() - INTERVAL ${EXT_SYNC_CLAIM_EXPIRY_MINUTES} MINUTE))`,
    { id }
  );
  return result.affectedRows > 0;
}

/** Records the outcome of a claimed attempt. Guarded on SENDING so a late result can't overwrite a
 * newer state. */
async function completeExternalSync(id, { sent, error, response }) {
  await pool.query(
    `UPDATE quality_inspections
     SET ext_sync_status = :status,
         ext_synced_at = IF(:sent, NOW(), ext_synced_at),
         ext_sync_error = :error,
         ext_sync_response = :response,
         ext_sync_claimed_at = NULL
     WHERE id = :id AND ext_sync_status = 'SENDING'`,
    {
      id,
      status: sent ? 'SENT' : 'FAILED',
      sent: sent ? 1 : 0,
      error: error ? String(error).slice(0, 500) : null,
      response: response != null ? String(response).slice(0, 4000) : null,
    }
  );
}

/** Queues the report for an inspection released before external sync existed (status still NULL). */
async function queueExternalSync(id) {
  await pool.query(
    `UPDATE quality_inspections SET ext_sync_status = 'PENDING', ext_sync_attempts = 0
     WHERE id = :id AND released_to_inventory = 1 AND ext_sync_status IS NULL`,
    { id }
  );
}

/** Notes why a PENDING report wasn't attempted (e.g. API not configured) without using up an attempt. */
async function noteExternalSyncSkipped(id, reason) {
  await pool.query(`UPDATE quality_inspections SET ext_sync_error = :reason WHERE id = :id AND ext_sync_status = 'PENDING'`, {
    id,
    reason: String(reason).slice(0, 500),
  });
}

/** Released inspections whose report still has to go out: PENDING, FAILED under the automatic
 * attempt cap, or an abandoned SENDING claim. Oldest release first. */
async function findExternalSyncDue(maxAttempts, limit = 50) {
  const [rows] = await pool.query(
    `SELECT id FROM quality_inspections
     WHERE released_to_inventory = 1
       AND (ext_sync_status = 'PENDING'
            OR (ext_sync_status = 'FAILED' AND ext_sync_attempts < :maxAttempts)
            OR (ext_sync_status = 'SENDING' AND ext_sync_claimed_at < NOW() - INTERVAL ${EXT_SYNC_CLAIM_EXPIRY_MINUTES} MINUTE))
     ORDER BY released_at, id
     LIMIT :limit`,
    { maxAttempts, limit }
  );
  return rows.map((r) => r.id);
}

/** Accepted vs. rejected quantity recorded against this machine's inspections for one shift on
 * one day - the real input to an OEE Quality % (see machineInsights.service.js#getMachineInsights).
 * quantity_accepted/quantity_rejected are NULL until an inspection is actually decided, and SUM()
 * skips NULLs on its own, so an inspection still UNDER_INSPECTION simply doesn't contribute yet. */
/** windowStart/windowEnd is the shift's actual [start, end) time range (machineInsights.service.js
 * #shiftWindow) - decided_at (when the accepted/rejected quantities were actually recorded)
 * falling in it is what decides membership. Not inspection_datetime, which is the *start* time of
 * the inspection (an LPI started late in one shift and decided in the next belongs to the next),
 * and not the snapshotted shift_id either (just a copy of the lot's shift_id at start time).
 * Same "submitted time, not a stored schedule field" rule as runtime/production elsewhere in
 * Machine Insights. */
async function sumQualityForMachineShift(machineId, windowStart, windowEnd) {
  const [[row]] = await pool.query(
    // stage = 'LPI' is hard-coded, not a parameter: only a Last Piece Inspection disposes of the
    // lot's full accepted/rejected quantity - an FPI decision (a single sample piece) must never
    // shift this number, which feeds OEE Quality% (machineInsights.service.js#computeOee).
    `SELECT COALESCE(SUM(quantity_accepted), 0) AS accepted_qty, COALESCE(SUM(quantity_rejected), 0) AS rejected_qty
     FROM quality_inspections
     WHERE machine_id = :machineId AND stage = 'LPI' AND decided_at >= :windowStart AND decided_at < :windowEnd`,
    { machineId, windowStart, windowEnd }
  );
  return row;
}

module.exports = {
  syncOpenProducedQty,
  findPendingInspectionQueue,
  countPendingInspections,
  findMachinePlanningRow,
  findByMachinePlanningIdAndStage,
  findById,
  findLatestForPreview,
  findAll,
  create,
  findParameterResults,
  replaceParameterResults,
  findDefects,
  addDefect,
  findDefectById,
  removeDefect,
  findStatusHistory,
  insertStatusHistory,
  sumQualityForMachineShift,
  recordDecision,
  reopenForRework,
  markReleased,
  claimExternalSync,
  completeExternalSync,
  queueExternalSync,
  noteExternalSyncSkipped,
  findExternalSyncDue,
};
