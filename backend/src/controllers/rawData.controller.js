const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const service = require('../services/rawData.service');

const ingest = asyncHandler(async (req, res) => {
  const id = await service.ingest(req.body);
  success(res, { message: 'Reading queued', data: { id }, statusCode: 201 });
});

module.exports = { ingest };
