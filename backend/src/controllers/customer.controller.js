const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const customerService = require('../services/customer.service');

const list = asyncHandler(async (req, res) => {
  const { rows, meta } = await customerService.list(req.query);
  success(res, { message: 'OK', data: rows, meta });
});

const create = asyncHandler(async (req, res) => {
  const customer = await customerService.create(req.body, req);
  success(res, { message: 'Customer created', data: customer, statusCode: 201 });
});

const update = asyncHandler(async (req, res) => {
  const customer = await customerService.update(Number(req.params.id), req.body, req);
  success(res, { message: 'Customer updated', data: customer });
});

const remove = asyncHandler(async (req, res) => {
  await customerService.remove(Number(req.params.id), req);
  success(res, { message: 'Customer deleted', data: {} });
});

module.exports = { list, create, update, remove };
