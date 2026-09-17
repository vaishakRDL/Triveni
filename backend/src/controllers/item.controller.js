const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const itemService = require('../services/item.service');

const list = asyncHandler(async (req, res) => {
  const { rows, meta } = await itemService.list(req.query);
  success(res, { message: 'OK', data: rows, meta });
});

const create = asyncHandler(async (req, res) => {
  const item = await itemService.create(req.body, req);
  success(res, { message: 'Item created', data: item, statusCode: 201 });
});

const update = asyncHandler(async (req, res) => {
  const item = await itemService.update(Number(req.params.id), req.body, req);
  success(res, { message: 'Item updated', data: item });
});

const remove = asyncHandler(async (req, res) => {
  await itemService.remove(Number(req.params.id), req);
  success(res, { message: 'Item deleted', data: {} });
});

module.exports = { list, create, update, remove };
