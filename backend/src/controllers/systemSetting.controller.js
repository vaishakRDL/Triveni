const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const systemSettingService = require('../services/systemSetting.service');

const getDataSourceStatus = asyncHandler(async (req, res) => {
  const status = await systemSettingService.getDataSourceStatus();
  success(res, { message: 'OK', data: status });
});

const setDataSource = asyncHandler(async (req, res) => {
  const status = await systemSettingService.setDataSource(req.body.source, req);
  success(res, { message: `Data source switched to ${req.body.source}`, data: status });
});

module.exports = { getDataSourceStatus, setDataSource };
