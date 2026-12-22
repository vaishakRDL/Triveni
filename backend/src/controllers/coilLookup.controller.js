const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const coilLookupService = require('../services/coilLookup.service');
const coilRepository = require('../repositories/coil.repository');

const lookup = asyncHandler(async (req, res) => {
  const coilNo = (req.params.coilNo || '').trim();
  const div = (req.query.div || '').trim();
  if (!coilNo) {
    throw ApiError.badRequest('coilNo is required');
  }
  if (!div) {
    throw ApiError.badRequest('div (query param) is required');
  }
  const info = await coilLookupService.lookupCoil(coilNo, div);
  success(res, { message: 'OK', data: info });
});

/** Grades already used on coils - suggestions for the operator app's Grade field. */
const grades = asyncHandler(async (req, res) => success(res, { message: 'OK', data: await coilRepository.findGrades() }));

module.exports = { lookup, grades };
