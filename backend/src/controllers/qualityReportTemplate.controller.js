const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const service = require('../services/qualityReportTemplate.service');
const pdfService = require('../services/qualityInspectionPdf.service');

// ?machineId=5 -> that machine's templates, ?machineId=default -> just the default row,
// omitted -> every template across every machine.
function parseMachineIdQuery(value) {
  if (value === undefined) return undefined;
  if (value === 'default') return null;
  return Number(value);
}

const list = asyncHandler(async (req, res) => {
  const templates = await service.list({
    machineId: parseMachineIdQuery(req.query.machineId),
    reportType: req.query.reportType,
  });
  success(res, { message: 'OK', data: templates });
});

const fieldSources = asyncHandler(async (req, res) => {
  success(res, { message: 'OK', data: service.getFieldSourceOptions() });
});

const getById = asyncHandler(async (req, res) => {
  const template = await service.getById(Number(req.params.id));
  success(res, { message: 'OK', data: template });
});

const create = asyncHandler(async (req, res) => {
  const template = await service.create(req.body, req);
  success(res, { message: 'Report template created', data: template, statusCode: 201 });
});

const update = asyncHandler(async (req, res) => {
  const template = await service.update(Number(req.params.id), req.body, req);
  success(res, { message: 'Report template updated', data: template });
});

const remove = asyncHandler(async (req, res) => {
  await service.remove(Number(req.params.id), req);
  success(res, { message: 'Report template deleted', data: null });
});

// Live preview while editing - renders the given (possibly unsaved) layoutJson against the most
// recent inspection for that machine, without touching the saved template row.
const preview = asyncHandler(async (req, res) => {
  const machineId = req.body.machineId ?? null;
  await pdfService.previewLayout(machineId, req.body.layoutJson, res);
});

module.exports = { list, fieldSources, getById, create, update, remove, preview };
