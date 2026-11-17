const { pool } = require('../config/database');

const BASE_SELECT = `
  SELECT qo.*, m.machine_code, m.machine_name, s.shift_name,
         dc.defect_code, dc.defect_name, dc.category AS defect_category,
         rb.full_name AS raised_by_name, resp.full_name AS responsible_name,
         resolver.full_name AS resolved_by_name, closer.full_name AS closed_by_name
  FROM quality_observations qo
  JOIN machines m ON m.id = qo.machine_id
  LEFT JOIN shifts s ON s.id = qo.shift_id
  LEFT JOIN quality_defect_catalog dc ON dc.id = qo.defect_catalog_id
  LEFT JOIN users rb ON rb.id = qo.raised_by
  LEFT JOIN users resp ON resp.id = qo.responsible_user_id
  LEFT JOIN users resolver ON resolver.id = qo.resolved_by
  LEFT JOIN users closer ON closer.id = qo.closed_by
`;

async function findById(id, connection = pool) {
  const [rows] = await connection.query(`${BASE_SELECT} WHERE qo.id = :id`, { id });
  return rows[0] || null;
}

/** Traceability list - full history across every observation, filterable. Mirrors
 * qualityInspection.repository.js#findAll's pagination shape. */
async function findAll({ status, severity, machineId, machinePlanningId, itemCode, dateFrom, dateTo, page = 1, pageSize = 25 } = {}) {
  const conditions = ['1=1'];
  const params = {};
  if (status) {
    conditions.push('qo.status = :status');
    params.status = status;
  }
  if (severity) {
    conditions.push('qo.severity = :severity');
    params.severity = severity;
  }
  if (machineId) {
    conditions.push('qo.machine_id = :machineId');
    params.machineId = machineId;
  }
  if (machinePlanningId) {
    conditions.push('qo.machine_planning_id = :machinePlanningId');
    params.machinePlanningId = machinePlanningId;
  }
  if (itemCode) {
    conditions.push('qo.item_code LIKE :itemCode');
    params.itemCode = `%${itemCode}%`;
  }
  if (dateFrom) {
    conditions.push('qo.raised_at >= :dateFrom');
    params.dateFrom = dateFrom;
  }
  if (dateTo) {
    conditions.push('qo.raised_at <= :dateTo');
    params.dateTo = dateTo;
  }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const limit = Number(pageSize);
  const offset = (Number(page) - 1) * limit;

  const [rows] = await pool.query(`${BASE_SELECT} ${where} ORDER BY qo.id DESC LIMIT :limit OFFSET :offset`, { ...params, limit, offset });
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM quality_observations qo ${where}`, params);
  return { rows, total, page: Number(page), pageSize: limit };
}

async function create(data, connection) {
  const [result] = await connection.query(
    `INSERT INTO quality_observations
       (observation_no, machine_planning_id, production_order_id, machine_id, shift_id,
        order_no, lot_no, item_code, item_name, customer_name,
        defect_catalog_id, observation_details, severity, quantity_affected, corrective_action,
        responsible_user_id, raised_by)
     VALUES
       (:observationNo, :machinePlanningId, :productionOrderId, :machineId, :shiftId,
        :orderNo, :lotNo, :itemCode, :itemName, :customerName,
        :defectCatalogId, :observationDetails, :severity, :quantityAffected, :correctiveAction,
        :responsibleUserId, :raisedBy)`,
    {
      observationNo: data.observationNo,
      machinePlanningId: data.machinePlanningId ?? null,
      productionOrderId: data.productionOrderId ?? null,
      machineId: data.machineId,
      shiftId: data.shiftId ?? null,
      orderNo: data.orderNo ?? null,
      lotNo: data.lotNo ?? null,
      itemCode: data.itemCode ?? null,
      itemName: data.itemName ?? null,
      customerName: data.customerName ?? null,
      defectCatalogId: data.defectCatalogId ?? null,
      observationDetails: data.observationDetails,
      severity: data.severity,
      quantityAffected: data.quantityAffected ?? null,
      correctiveAction: data.correctiveAction ?? null,
      responsibleUserId: data.responsibleUserId ?? null,
      raisedBy: data.raisedBy ?? null,
    }
  );
  return result.insertId;
}

async function updateStatus(id, { status, changedBy }, connection) {
  const sets = ['status = :status'];
  const params = { id, status };
  if (status === 'RESOLVED') {
    sets.push('resolved_at = NOW()', 'resolved_by = :resolvedBy');
    params.resolvedBy = changedBy ?? null;
  }
  if (status === 'CLOSED') {
    sets.push('closed_at = NOW()', 'closed_by = :closedBy');
    params.closedBy = changedBy ?? null;
  }
  await connection.query(`UPDATE quality_observations SET ${sets.join(', ')} WHERE id = :id`, params);
}

async function updateCorrectiveAction(id, correctiveAction, connection = pool) {
  await connection.query(`UPDATE quality_observations SET corrective_action = :correctiveAction WHERE id = :id`, {
    id,
    correctiveAction: correctiveAction ?? null,
  });
}

async function findStatusHistory(observationId, connection = pool) {
  const [rows] = await connection.query(
    `SELECT qosh.*, u.full_name AS changed_by_name
     FROM quality_observation_status_history qosh
     LEFT JOIN users u ON u.id = qosh.changed_by
     WHERE qosh.observation_id = :observationId
     ORDER BY qosh.id`,
    { observationId }
  );
  return rows;
}

async function insertStatusHistory({ observationId, fromStatus, toStatus, changedBy, remarks }, connection) {
  await connection.query(
    `INSERT INTO quality_observation_status_history (observation_id, from_status, to_status, changed_by, remarks)
     VALUES (:observationId, :fromStatus, :toStatus, :changedBy, :remarks)`,
    { observationId, fromStatus: fromStatus ?? null, toStatus, changedBy: changedBy ?? null, remarks: remarks ?? null }
  );
}

/** Open/In Progress counts for the Observations KPI tiles and the Quality Dashboard. */
async function countByStatus() {
  const [rows] = await pool.query(`SELECT status, COUNT(*) AS n FROM quality_observations GROUP BY status`);
  return rows;
}

module.exports = {
  findById,
  findAll,
  create,
  updateStatus,
  updateCorrectiveAction,
  findStatusHistory,
  insertStatusHistory,
  countByStatus,
};
