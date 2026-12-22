const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const coilReportService = require('../services/coilReport.service');
const coilStockService = require('../services/coilStock.service');

const options = asyncHandler(async (req, res) => success(res, { message: 'OK', data: await coilReportService.getOptions() }));
const report = asyncHandler(async (req, res) => success(res, { message: 'OK', data: await coilReportService.getReport(req.query) }));
const trace = asyncHandler(async (req, res) => success(res, { message: 'OK', data: await coilReportService.getCoilTrace(req.params.id) }));
const addStock = asyncHandler(async (req, res) => {
  await coilStockService.addAdditionalStock(Number(req.params.id), { weight: req.body.weight, remarks: req.body.remarks }, req.user?.id);
  success(res, { message: 'Stock added', data: await coilReportService.getCoilTrace(req.params.id) });
});
const setLocation = asyncHandler(async (req, res) => {
  await coilStockService.setCoilLocation(Number(req.params.id), req.body.locationId ?? null);
  success(res, { message: 'Location updated', data: null });
});
const exportReport = asyncHandler(async (req, res) => {
  await coilReportService.exportReport(req.query.format, req.query, res);
});

module.exports = { options, report, trace, addStock, setLocation, exportReport };
