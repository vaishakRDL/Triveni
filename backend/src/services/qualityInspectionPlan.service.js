const { withTransaction } = require('../config/database');
const qualityInspectionPlanRepository = require('../repositories/qualityInspectionPlan.repository');
const ApiError = require('../utils/ApiError');
const auditService = require('./audit.service');

async function list({ activeOnly } = {}) {
  return qualityInspectionPlanRepository.findAll({ activeOnly: activeOnly !== false });
}

async function getById(id) {
  const plan = await qualityInspectionPlanRepository.findById(id);
  if (!plan) throw ApiError.notFound('Inspection plan not found');
  const parameters = await qualityInspectionPlanRepository.findParameters(id, { activeOnly: true });
  return { ...plan, parameters };
}

function scopeLabel({ customerId, itemCode }) {
  if (customerId && itemCode) return 'this Customer + Item';
  if (itemCode) return 'this Item (any customer)';
  return 'General (all customers and items)';
}

/** Refuses a second active plan for the same scope - findMatchingPlan would otherwise silently
 * pick the newest and the other plan's parameters would never show. Only checked when the plan is
 * (or becomes) active in a scope it wasn't already active in, so any duplicate pair that predates
 * this check can still be edited in place without being forced apart first. */
async function assertScopeFree(data, existing) {
  const willBeActive = data.isActive === undefined ? (existing ? !!existing.is_active : true) : !!data.isActive;
  if (!willBeActive) return;
  const inspectionType = data.inspectionType || 'FINAL';
  if (existing) {
    const sameScope =
      (existing.customer_id || null) === (data.customerId || null) &&
      (existing.item_code || null) === (data.itemCode || null) &&
      existing.inspection_type === inspectionType;
    if (sameScope && existing.is_active) return;
  }
  const clash = await qualityInspectionPlanRepository.findActiveByScope({
    customerId: data.customerId,
    itemCode: data.itemCode,
    inspectionType,
    excludeId: existing?.id,
  });
  if (clash) {
    throw ApiError.conflict(
      `"${clash.plan_name}" is already the active plan for ${scopeLabel(data)} - edit that plan, or deactivate it first`
    );
  }
}

async function create(data, req) {
  await assertScopeFree(data, null);
  const planId = await withTransaction(async (connection) => {
    const id = await qualityInspectionPlanRepository.create({ ...data, createdBy: req.user.id }, connection);
    await qualityInspectionPlanRepository.replaceParameters(id, data.parameters, connection);
    return id;
  });

  const plan = await getById(planId);
  await auditService.fromRequest(req, { action: 'CREATE', module: 'quality_inspection_plan', recordId: planId, newValue: plan });
  return plan;
}

async function update(id, data, req) {
  const existing = await getById(id);
  await assertScopeFree(data, existing);

  await withTransaction(async (connection) => {
    await qualityInspectionPlanRepository.update(id, data, req.user.id, connection);
    await qualityInspectionPlanRepository.replaceParameters(id, data.parameters, connection);
  });

  const updated = await getById(id);
  await auditService.fromRequest(req, {
    action: 'UPDATE',
    module: 'quality_inspection_plan',
    recordId: id,
    oldValue: existing,
    newValue: updated,
  });
  return updated;
}

async function remove(id, req) {
  const existing = await qualityInspectionPlanRepository.findById(id);
  if (!existing) throw ApiError.notFound('Inspection plan not found');
  await qualityInspectionPlanRepository.deactivate(id, req.user.id);
  await auditService.fromRequest(req, { action: 'DELETE', module: 'quality_inspection_plan', recordId: id, oldValue: existing });
}

module.exports = { list, getById, create, update, remove };
