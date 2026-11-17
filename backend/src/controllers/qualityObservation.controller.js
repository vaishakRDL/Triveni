const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const service = require('../services/qualityObservation.service');

const list = asyncHandler(async (req, res) => {
  const { rows, meta } = await service.list(req.query);
  success(res, { message: 'OK', data: rows, meta });
});

const getById = asyncHandler(async (req, res) => {
  const observation = await service.getById(Number(req.params.id));
  success(res, { message: 'OK', data: observation });
});

const raise = asyncHandler(async (req, res) => {
  const observation = await service.raiseObservation(req.body, req);
  success(res, { message: 'Observation raised', data: observation, statusCode: 201 });
});

const transitionStatus = asyncHandler(async (req, res) => {
  const observation = await service.transitionStatus(Number(req.params.id), req.body, req);
  success(res, { message: 'Observation status updated', data: observation });
});

const addCorrectiveAction = asyncHandler(async (req, res) => {
  const observation = await service.addCorrectiveAction(Number(req.params.id), req.body.correctiveAction, req);
  success(res, { message: 'Corrective action saved', data: observation });
});

module.exports = { list, getById, raise, transitionStatus, addCorrectiveAction };
