const { pool, withTransaction } = require('../config/database');
const qualityInspectionRepository = require('../repositories/qualityInspection.repository');
const qualityInspectionPlanRepository = require('../repositories/qualityInspectionPlan.repository');
const customerRepository = require('../repositories/customer.repository');
const qualityDefectCatalogRepository = require('../repositories/qualityDefectCatalog.repository');
const qualityCapaRepository = require('../repositories/qualityCapa.repository');
const inventoryService = require('./inventory.service');
const externalProducedQtySync = require('./externalProducedQtySync.service');
const { generateInspectionNo } = require('../utils/qualityInspectionNoGenerator');
const { parsePagination, buildMeta } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');
const { acceptedWeight } = require('../utils/producedWeight');
const auditService = require('./audit.service');

// A report can only be edited (parameters/defects/decision) while it's actively being worked -
// REWORK_REQUIRED and the terminal states must go through reopenForRework/are locked entirely.
const EDITABLE_STATUSES = new Set(['UNDER_INSPECTION', 'HOLD']);

async function listPendingInspectionQueue(query) {
  const { page, pageSize } = parsePagination(query);
  const [{ rows, total }, counts] = await Promise.all([
    qualityInspectionRepository.findPendingInspectionQueue({ search: query.search, page, pageSize }),
    qualityInspectionRepository.countPendingInspections(),
  ]);
  return { rows, meta: buildMeta({ page, pageSize, total }), counts };
}

async function assembleDetail(inspection) {
  const [parameterResults, defects, statusHistory, capa] = await Promise.all([
    qualityInspectionRepository.findParameterResults(inspection.id, inspection.attempt_no),
    qualityInspectionRepository.findDefects(inspection.id, inspection.attempt_no),
    qualityInspectionRepository.findStatusHistory(inspection.id),
    qualityCapaRepository.findByInspectionId(inspection.id),
  ]);
  return { ...inspection, parameterResults, defects, statusHistory, capa };
}

/** Loads an inspection, first bringing a still-open report's Produced Sheets / Slits up to the
 * lot's latest produced_qty (see qualityInspectionRepository.syncOpenProducedQty). */
async function findCurrent(id) {
  const inspection = await qualityInspectionRepository.findById(id);
  if (inspection && EDITABLE_STATUSES.has(inspection.status) && inspection.machine_planning_id) {
    const changed = await qualityInspectionRepository.syncOpenProducedQty(inspection.machine_planning_id);
    if (changed) return qualityInspectionRepository.findById(id);
  }
  return inspection;
}

async function getById(id) {
  const inspection = await findCurrent(id);
  if (!inspection) throw ApiError.notFound('Quality inspection not found');
  const detail = await assembleDetail(inspection);
  // Lets the inspection screen hide the external-sync banner/Retry when the flag is off.
  // accepted_weight: KG the accepted Sheets / Slits add to stock on release (stock is in KG).
  return { ...detail, accepted_weight: acceptedWeight(inspection), ext_sync_enabled: externalProducedQtySync.isEnabled() };
}

async function list(query) {
  const { page, pageSize } = parsePagination(query);
  const { rows, total } = await qualityInspectionRepository.findAll({
    status: query.status,
    stage: query.stage,
    machineId: query.machineId,
    itemCode: query.itemCode,
    customerName: query.customerName,
    inspectorId: query.inspectorId,
    dateFrom: query.dateFrom,
    dateTo: query.dateTo,
    page,
    pageSize,
  });
  return { rows, meta: buildMeta({ page, pageSize, total }) };
}

// LPI keeps using 'FINAL' exactly as the single stage did before this was ever a choice; FPI
// gets its own tier so an Inspection Plan can define different first-piece parameters/tolerances.
const STAGE_DEFAULT_INSPECTION_TYPE = { FPI: 'FPI', LPI: 'FINAL' };

/**
 * Opens a fresh Quality Inspection Report for one stage (FPI or LPI) of a lot. One report ever
 * exists per (machine_planning row, stage) (enforced by a UNIQUE key) - once it exists, further
 * inspection passes for that same stage go through reopenForRework, not another call here. The
 * two stages are otherwise fully independent: a lot can have an open/closed FPI and an open/
 * closed LPI at the same time. Everything on the header is a snapshot taken right now, so later
 * edits to the source machine_planning row never rewrite this report's history.
 */
async function startInspection(machinePlanningId, stage, { inspectionType } = {}, req) {
  if (!['FPI', 'LPI'].includes(stage)) throw ApiError.badRequest('stage must be FPI or LPI');

  const lot = await qualityInspectionRepository.findMachinePlanningRow(machinePlanningId);
  if (!lot) throw ApiError.notFound('Machine planning row not found');
  if (!lot.machine_id) throw ApiError.badRequest('This lot has no machine assigned yet');

  // Completion itself is weight-based (see qualityInspection.repository.js#NEEDS_LPI_SQL), so the
  // row's status is the single source of truth for "fully produced".
  if (stage === 'LPI' && lot.production_status !== 'COMPLETED') {
    throw ApiError.badRequest('This lot is not yet fully produced');
  }
  if (stage === 'FPI' && !lot.production_start_at) {
    throw ApiError.badRequest('This lot has not started production yet');
  }

  const existing = await qualityInspectionRepository.findByMachinePlanningIdAndStage(machinePlanningId, stage);
  if (existing) {
    throw ApiError.conflict(
      `This lot already has a ${stage} inspection ${existing.inspection_no} (${existing.status}) - reopen it instead of starting a new one`
    );
  }

  const resolvedType = inspectionType || STAGE_DEFAULT_INSPECTION_TYPE[stage];

  // Best-effort resolution of this lot's free-text customer_name to a Customers master row, purely
  // to find the customer+item-specific Inspection Plan tier - see
  // customer.repository.js#findByName and qualityInspectionPlan.repository.js#findMatchingPlan.
  const customer = await customerRepository.findByName(lot.customer_name);
  const plan = await qualityInspectionPlanRepository.findMatchingPlan(customer?.id, lot.item_code, resolvedType);

  const inspectionId = await withTransaction(async (connection) => {
    const inspectionNo = await generateInspectionNo(connection);
    const id = await qualityInspectionRepository.create(
      {
        inspectionNo,
        machinePlanningId,
        stage,
        // The line item's own Order No, typed per row in the uploaded Excel file
        // (mp.source_order_no) - falls back to the parent production_order.order_no (lot.order_no,
        // from findMachinePlanningRow's join) only for lots imported before that column existed.
        orderNo: lot.source_order_no || lot.order_no,
        lotNo: lot.lot_no,
        itemCode: lot.item_code,
        thick: lot.thick,
        width: lot.width,
        length: lot.length,
        itemName: lot.item_name,
        customerName: lot.customer_name,
        machineId: lot.machine_id,
        operatorName: lot.operator_name,
        shiftId: lot.shift_id,
        quantityProduced: lot.produced_qty,
        coilNo: lot.coil_no,
        grade: lot.grade,
        coilSize: lot.coil_size,
        coilWt: lot.coil_wt,
        inspectionPlanId: plan?.id,
        inspectionType: resolvedType,
        sampleSize: plan?.sample_size ?? 1,
        inspectionDatetime: new Date(),
        inspectorId: req.user?.id,
      },
      connection
    );
    await qualityInspectionRepository.insertStatusHistory(
      { inspectionId: id, fromStatus: null, toStatus: 'UNDER_INSPECTION', changedBy: req.user?.id, remarks: 'Inspection started' },
      connection
    );
    return id;
  });

  const inspection = await getById(inspectionId);
  await auditService.fromRequest(req, { action: 'CREATE', module: 'quality_inspection', recordId: inspectionId, newValue: inspection });
  return inspection;
}

function assertEditable(inspection) {
  if (!EDITABLE_STATUSES.has(inspection.status)) {
    throw ApiError.badRequest(`This inspection cannot be edited while it is ${inspection.status}`);
  }
}

/** Replaces this attempt's whole parameter-results set - the form always submits every row
 * together, so delete-then-insert (see the repository) is simpler than a per-row upsert. */
async function saveParameterResults(inspectionId, results, req) {
  const inspection = await qualityInspectionRepository.findById(inspectionId);
  if (!inspection) throw ApiError.notFound('Quality inspection not found');
  assertEditable(inspection);

  await qualityInspectionRepository.replaceParameterResults(inspectionId, inspection.attempt_no, results);

  await auditService.fromRequest(req, {
    action: 'UPDATE',
    module: 'quality_inspection',
    recordId: inspectionId,
    newValue: { parameterResults: results },
  });
  return qualityInspectionRepository.findParameterResults(inspectionId, inspection.attempt_no);
}

async function addDefect(inspectionId, data, req) {
  const inspection = await qualityInspectionRepository.findById(inspectionId);
  if (!inspection) throw ApiError.notFound('Quality inspection not found');
  assertEditable(inspection);

  const defect = await qualityDefectCatalogRepository.findById(data.defectCatalogId);
  if (!defect || !defect.is_active) throw ApiError.badRequest('Invalid or inactive defect code');

  const defectRowId = await qualityInspectionRepository.addDefect(
    inspectionId,
    inspection.attempt_no,
    { ...data, createdBy: req.user?.id },
    pool
  );

  await auditService.fromRequest(req, {
    action: 'CREATE',
    module: 'quality_inspection_defect',
    recordId: defectRowId,
    newValue: { inspectionId, ...data },
  });
  return qualityInspectionRepository.findDefects(inspectionId, inspection.attempt_no);
}

async function removeDefect(defectRowId, req) {
  const defectRow = await qualityInspectionRepository.findDefectById(defectRowId);
  if (!defectRow) throw ApiError.notFound('Defect entry not found');

  const inspection = await qualityInspectionRepository.findById(defectRow.inspection_id);
  assertEditable(inspection);

  await qualityInspectionRepository.removeDefect(defectRowId);
  await auditService.fromRequest(req, {
    action: 'DELETE',
    module: 'quality_inspection_defect',
    recordId: defectRowId,
    oldValue: defectRow,
  });
  return qualityInspectionRepository.findDefects(inspection.id, inspection.attempt_no);
}

/**
 * Records the inspector's decision: Approved / Approved with Deviation / Partially Accepted /
 * Rework Required / Rejected / Hold. Only possible while the report is actively being worked
 * (UNDER_INSPECTION or HOLD) - a Rework Required report must be reopened first.
 * quantity_accepted + quantity_rework + quantity_rejected can never exceed quantity_produced
 * (rework and rejected quantities never enter Finished Goods stock - only accepted does, via
 * releaseToInventory below); an optional CAPA record is created alongside the decision when
 * corrective/preventive action fields are supplied.
 */
async function recordDecision(inspectionId, data, req) {
  const inspection = await findCurrent(inspectionId);
  if (!inspection) throw ApiError.notFound('Quality inspection not found');
  assertEditable(inspection);

  const accepted = Number(data.quantityAccepted || 0);
  const rework = Number(data.quantityRework || 0);
  const rejected = Number(data.quantityRejected || 0);
  // An FPI report snapshots produced_qty at the moment FPI was started - often 0, since FPI
  // fires right after setup, before the bulk run. What's actually being measured there is the
  // plan's sample size (default 1), not the lot's eventual full quantity. LPI is unaffected -
  // quantity_produced there is always the lot's real final produced_qty, same as before.
  const produced = inspection.stage === 'FPI' ? Number(inspection.sample_size || 1) : Number(inspection.quantity_produced);
  if (accepted + rework + rejected > produced) {
    throw ApiError.badRequest('Quantity accepted + rework + rejected cannot exceed produced sheets / slits');
  }
  if (data.status === 'REJECTED' && !data.rejectionReason) {
    throw ApiError.badRequest('Rejection reason is required when the decision is Rejected');
  }

  await withTransaction(async (connection) => {
    await qualityInspectionRepository.recordDecision(inspectionId, data, connection);
    await qualityInspectionRepository.insertStatusHistory(
      {
        inspectionId,
        fromStatus: inspection.status,
        toStatus: data.status,
        changedBy: req.user?.id,
        remarks: data.remarks || data.rejectionReason || null,
      },
      connection
    );
    if (data.capa?.correctiveAction) {
      await qualityCapaRepository.create({ ...data.capa, inspectionId, createdBy: req.user?.id }, connection);
    }
  });

  const updated = await getById(inspectionId);
  await auditService.fromRequest(req, {
    action: 'DECISION',
    module: 'quality_inspection',
    recordId: inspectionId,
    oldValue: { status: inspection.status },
    newValue: updated,
  });
  return updated;
}

/** Reopens a Rework Required / Hold report for another inspection pass. A rework reopen bumps
 * attempt_no (a fresh measurement round, since physical rework happened in between) - a hold
 * reopen just resumes the same attempt, since nothing physically changed while it was held. */
async function reopenForRework(inspectionId, req) {
  const inspection = await qualityInspectionRepository.findById(inspectionId);
  if (!inspection) throw ApiError.notFound('Quality inspection not found');
  if (!['REWORK_REQUIRED', 'HOLD'].includes(inspection.status)) {
    throw ApiError.badRequest('Only a Rework Required or Hold inspection can be reopened');
  }

  const nextAttemptNo = inspection.status === 'REWORK_REQUIRED' ? inspection.attempt_no + 1 : inspection.attempt_no;

  await withTransaction(async (connection) => {
    await qualityInspectionRepository.reopenForRework(inspectionId, nextAttemptNo, connection);
    await qualityInspectionRepository.insertStatusHistory(
      {
        inspectionId,
        fromStatus: inspection.status,
        toStatus: 'UNDER_INSPECTION',
        changedBy: req.user?.id,
        remarks: inspection.status === 'REWORK_REQUIRED' ? 'Reopened for re-inspection after rework' : 'Resumed from Hold',
      },
      connection
    );
  });

  const updated = await getById(inspectionId);
  await auditService.fromRequest(req, {
    action: 'REOPEN',
    module: 'quality_inspection',
    recordId: inspectionId,
    oldValue: { status: inspection.status, attemptNo: inspection.attempt_no },
    newValue: { status: 'UNDER_INSPECTION', attemptNo: nextAttemptNo },
  });
  return updated;
}

/** Releases the accepted quantity into Finished Goods stock via inventory.service.js - an
 * explicit action, not automatic on approval, since "Release to Store" is its own distinct
 * workflow step per the spec. Eligible from any decision that left an accepted quantity on the
 * table (a full Approve, an Approve with Deviation, or a Partially Accepted lot where the rest
 * went to rework/reject) - a lot can be released exactly once, enforced both here
 * (`released_to_inventory`) and at the DB level (inventory_transactions' unique key on
 * quality_inspection_id), so a duplicate/concurrent request can never post stock twice. */
async function releaseToInventory(inspectionId, req) {
  const inspection = await qualityInspectionRepository.findById(inspectionId);
  if (!inspection) throw ApiError.notFound('Quality inspection not found');
  if (inspection.stage !== 'LPI') {
    throw ApiError.badRequest('Only a Last Piece Inspection can be released to inventory');
  }
  if (!['APPROVED', 'APPROVED_WITH_DEVIATION', 'PARTIALLY_ACCEPTED'].includes(inspection.status)) {
    throw ApiError.badRequest('Only an Approved, Approved with Deviation, or Partially Accepted inspection can be released to inventory');
  }
  if (inspection.released_to_inventory) throw ApiError.conflict('This inspection has already been released to inventory');

  const qty = Number(inspection.quantity_accepted);
  if (!qty || qty <= 0) throw ApiError.badRequest('There is no accepted quantity to release');
  // Stock is counted in KG - refuse up front (nothing posted) if the weight can't be calculated.
  const weight = acceptedWeight(inspection);
  if (!(weight > 0)) {
    throw ApiError.badRequest(
      'The accepted weight (kg) cannot be calculated for this lot - check its Thick / Width / Length (sheets) or Coil Info (slits) before releasing'
    );
  }

  let transaction;
  await withTransaction(async (connection) => {
    transaction = await inventoryService.postQualityAcceptance(inspection, req, connection);
    await qualityInspectionRepository.markReleased(inspectionId, req.user?.id, connection, {
      queueExternalSync: externalProducedQtySync.isEnabled(),
    });
  });

  await auditService.fromRequest(req, {
    action: 'RELEASE',
    module: 'quality_inspection',
    recordId: inspectionId,
    newValue: { itemCode: inspection.item_code, thick: inspection.thick, width: inspection.width, length: inspection.length, quantityReleased: qty, weightReleasedKg: Number(transaction.quantity), transactionNo: transaction.transaction_no },
  });

  // The stock release is committed at this point. Reporting Produced Qty to the external system
  // happens after it - only when the PRODUCED_QTY_API_ENABLED flag is on - and never throws: a
  // failure leaves the report FAILED for retry, it doesn't undo or fail the release.
  if (externalProducedQtySync.isEnabled()) {
    await externalProducedQtySync.syncInspection(inspectionId, { trigger: 'release' });
  }

  const updated = await getById(inspectionId);
  return { ...updated, inventoryTransaction: transaction };
}

/** Manual retry of the external Produced Qty report for an already-released inspection. A report
 * that already went through is never sent again. */
async function retryExternalSync(inspectionId, req) {
  const inspection = await qualityInspectionRepository.findById(inspectionId);
  if (!inspection) throw ApiError.notFound('Quality inspection not found');
  if (!externalProducedQtySync.isEnabled()) {
    throw ApiError.badRequest('External Produced Qty integration is disabled (PRODUCED_QTY_API_ENABLED)');
  }
  if (!inspection.released_to_inventory) throw ApiError.badRequest('Only an inspection released to inventory can be sent');
  if (inspection.ext_sync_status === 'SENT') throw ApiError.conflict('Produced Qty has already been sent for this inspection');
  // Released before this feature existed (no outbox row yet) - queue it now.
  if (!inspection.ext_sync_status) await qualityInspectionRepository.queueExternalSync(inspectionId);

  const result = await externalProducedQtySync.syncInspection(inspectionId, { trigger: `manual retry by user ${req.user?.id ?? '-'}` });
  if (result === 'SKIPPED') throw ApiError.conflict('Produced Qty is being sent right now - refresh in a moment');
  return getById(inspectionId);
}

module.exports = {
  listPendingInspectionQueue,
  getById,
  list,
  startInspection,
  saveParameterResults,
  addDefect,
  removeDefect,
  recordDecision,
  reopenForRework,
  releaseToInventory,
  retryExternalSync,
};
