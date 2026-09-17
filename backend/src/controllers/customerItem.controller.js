const asyncHandler = require('../utils/asyncHandler');
const { success } = require('../utils/ApiResponse');
const customerItemService = require('../services/customerItem.service');

const list = asyncHandler(async (req, res) => {
  const rows = await customerItemService.getMappedItems(Number(req.params.customerId));
  success(res, { message: 'OK', data: rows });
});

const replace = asyncHandler(async (req, res) => {
  const rows = await customerItemService.replaceMappedItems(Number(req.params.customerId), req.body.itemIds, req);
  success(res, { message: 'Mapped items updated', data: rows });
});

module.exports = { list, replace };
