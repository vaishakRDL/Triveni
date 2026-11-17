const { withTransaction } = require('../config/database');
const qualityObservationRepository = require('../repositories/qualityObservation.repository');
const qualityInspectionRepository = require('../repositories/qualityInspection.repository');
const qualityDefectCatalogRepository = require('../repositories/qualityDefectCatalog.repository');
const { generateObservationNo } = require('../utils/qualityObservationNoGenerator');
const { parsePagination, buildMeta } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');
const auditService = require('./audit.service');

// Open -> In Progress -> Resolved -> Closed, plus reopening In Progress back to Open. Mirrors the
// "status != CLOSED" lifecycle idiom quality_capa already uses, just with the one extra Resolved
// step the request asks for. A terminal Closed observation can't be transitioned further.
const LEGAL_NEXT_STATUS = {
  OPEN: ['IN_PROGRESS'],
  IN_PROGRESS: ['OPEN', 'RESOLVED'],
  RESOLVED: ['IN_PROGRESS', 'CLOSED'],
  CLOSED: [],
};

async function getById(id) {
  const observation = await qualityObservationRepository.findById(id);
  if (!observation) throw ApiError.notFound('Quality observation not found');
  const statusHistory = await qualityObservationRepository.findStatusHistory(id);
  return { ...observation, statusHistory };
}

async function list(query) {
  const { page, pageSize } = parsePagination(query);
  const { rows, total } = await qualityObservationRepository.findAll({
    status: query.status,
    severity: query.severity,
    machineId: query.machineId,
    machinePlanningId: query.machinePlanningId,
    itemCode: query.itemCode,
    dateFrom: query.dateFrom,
    dateTo: query.dateTo,
    page,
    pageSize,
  });
  return { rows, meta: buildMeta({ page, pageSize, total }) };
}

/**
 * Raises a new In-Process Observation. Unlike a Quality Inspection, this isn't gated on any lot
 * lifecycle state - it can be raised at any time, against a specific lot (machinePlanningId,
 * snapshotted the same way quality_inspections snapshots its lot) or just against a
 * machine/production order in general, and multiple observations can exist for the same lot.
 */
async function raiseObservation(data, req) {
  const defect = data.defectCatalogId ? await qualityDefectCatalogRepository.findById(data.defectCatalogId) : null;
  if (data.defectCatalogId && (!defect || !defect.is_active)) throw ApiError.badRequest('Invalid or inactive defect code');

  let lot = null;
  if (data.machinePlanningId) {
    lot = await qualityInspectionRepository.findMachinePlanningRow(data.machinePlanningId);
    if (!lot) throw ApiError.notFound('Machine planning row not found');
  }
  const machineId = data.machineId ?? lot?.machine_id;
  if (!machineId) throw ApiError.badRequest('machineId is required (either directly, or via a machinePlanningId with a machine assigned)');

  const observationId = await withTransaction(async (connection) => {
    const observationNo = await generateObservationNo(connection);
    const id = await qualityObservationRepository.create(
      {
        observationNo,
        machinePlanningId: data.machinePlanningId ?? null,
        productionOrderId: lot?.order_id ?? data.productionOrderId ?? null,
        machineId,
        shiftId: data.shiftId ?? lot?.shift_id,
        orderNo: lot ? lot.source_order_no || lot.order_no : null,
        lotNo: lot?.lot_no ?? null,
        itemCode: data.itemCode ?? lot?.item_code ?? null,
        itemName: lot?.item_name ?? null,
        customerName: data.customerName ?? lot?.customer_name ?? null,
        defectCatalogId: data.defectCatalogId ?? null,
        observationDetails: data.observationDetails,
        severity: data.severity,
        quantityAffected: data.quantityAffected ?? null,
        correctiveAction: data.correctiveAction ?? null,
        responsibleUserId: data.responsibleUserId ?? null,
        raisedBy: req.user?.id,
      },
      connection
    );
    await qualityObservationRepository.insertStatusHistory(
      { observationId: id, fromStatus: null, toStatus: 'OPEN', changedBy: req.user?.id, remarks: 'Observation raised' },
      connection
    );
    return id;
  });

  const observation = await getById(observationId);
  await auditService.fromRequest(req, { action: 'CREATE', module: 'quality_observation', recordId: observationId, newValue: observation });
  return observation;
}

/** Enforces the Open -> In Progress -> Resolved -> Closed lifecycle (plus In Progress -> Open to
 * reopen). A terminal Closed observation can never be transitioned again. */
async function transitionStatus(id, { toStatus, remarks }, req) {
  const observation = await qualityObservationRepository.findById(id);
  if (!observation) throw ApiError.notFound('Quality observation not found');

  const legalNext = LEGAL_NEXT_STATUS[observation.status] || [];
  if (!legalNext.includes(toStatus)) {
    throw ApiError.badRequest(`Cannot move this observation from ${observation.status} to ${toStatus}`);
  }

  await withTransaction(async (connection) => {
    await qualityObservationRepository.updateStatus(id, { status: toStatus, changedBy: req.user?.id }, connection);
    await qualityObservationRepository.insertStatusHistory(
      { observationId: id, fromStatus: observation.status, toStatus, changedBy: req.user?.id, remarks: remarks ?? null },
      connection
    );
  });

  const updated = await getById(id);
  await auditService.fromRequest(req, {
    action: 'UPDATE',
    module: 'quality_observation',
    recordId: id,
    oldValue: { status: observation.status },
    newValue: { status: toStatus },
  });
  return updated;
}

async function addCorrectiveAction(id, correctiveAction, req) {
  const observation = await qualityObservationRepository.findById(id);
  if (!observation) throw ApiError.notFound('Quality observation not found');
  if (observation.status === 'CLOSED') throw ApiError.badRequest('This observation is already closed');

  await qualityObservationRepository.updateCorrectiveAction(id, correctiveAction);
  const updated = await getById(id);
  await auditService.fromRequest(req, {
    action: 'UPDATE',
    module: 'quality_observation',
    recordId: id,
    oldValue: { correctiveAction: observation.corrective_action },
    newValue: { correctiveAction },
  });
  return updated;
}

module.exports = { getById, list, raiseObservation, transitionStatus, addCorrectiveAction };
