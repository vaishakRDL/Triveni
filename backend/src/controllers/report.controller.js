const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const reportService = require('../services/report.service');
const reportExportService = require('../services/reportExport.service');

const production = asyncHandler(async (req, res) => {
  success(res, { message: 'OK', data: await reportService.getProductionReport(req.query) });
});

const runtime = asyncHandler(async (req, res) => {
  success(res, { message: 'OK', data: await reportService.getRuntimeReport(req.query) });
});

const machineDrilldown = asyncHandler(async (req, res) => {
  success(res, { message: 'OK', data: await reportService.getMachineDrilldown(req.query) });
});

const options = asyncHandler(async (req, res) => {
  success(res, { message: 'OK', data: await reportService.getOptions() });
});

const exportReport = asyncHandler(async (req, res) => {
  await reportExportService.exportReport(req.params.type, req.query.format, req.query, res);
});

module.exports = { options, production, runtime, machineDrilldown, exportReport };
