const qualityReportTemplateRepository = require('../repositories/qualityReportTemplate.repository');
const machineRepository = require('../repositories/machine.repository');
const { FIELD_SOURCES, SECTION_TYPES } = require('./qualityReportFields');
const ApiError = require('../utils/ApiError');
const auditService = require('./audit.service');

async function list({ machineId, reportType } = {}) {
  return qualityReportTemplateRepository.findAll({ machineId, reportType });
}

async function getById(id) {
  const template = await qualityReportTemplateRepository.findById(id);
  if (!template) throw ApiError.notFound('Report template not found');
  return template;
}

/** The whitelist the admin builder UI renders as pickable options - never free text. */
function getFieldSourceOptions() {
  return {
    sectionTypes: SECTION_TYPES,
    fields: Object.entries(FIELD_SOURCES).map(([source, { label }]) => ({ source, label })),
  };
}

async function assertMachineExists(machineId) {
  if (machineId == null) return;
  const machine = await machineRepository.findById(machineId);
  if (!machine) throw ApiError.badRequest('Machine not found');
}

async function create(data, req) {
  await assertMachineExists(data.machineId ?? null);
  const template = await qualityReportTemplateRepository.create({ ...data, createdBy: req.user.id });
  await auditService.fromRequest(req, { action: 'CREATE', module: 'quality_report_template', recordId: template.id, newValue: template });
  return template;
}

async function update(id, data, req) {
  const existing = await getById(id);
  const updated = await qualityReportTemplateRepository.update(id, data, req.user.id);
  await auditService.fromRequest(req, {
    action: 'UPDATE',
    module: 'quality_report_template',
    recordId: id,
    oldValue: existing,
    newValue: updated,
  });
  return updated;
}

async function remove(id, req) {
  const existing = await getById(id);
  if (existing.machine_id === null) throw ApiError.badRequest('The default template cannot be deleted');
  await qualityReportTemplateRepository.remove(id);
  await auditService.fromRequest(req, { action: 'DELETE', module: 'quality_report_template', recordId: id, oldValue: existing });
}

module.exports = { list, getById, getFieldSourceOptions, create, update, remove };
