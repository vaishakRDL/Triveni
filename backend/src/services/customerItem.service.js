const customerItemRepository = require('../repositories/customerItem.repository');
const customerRepository = require('../repositories/customer.repository');
const ApiError = require('../utils/ApiError');
const auditService = require('./audit.service');

async function getMappedItems(customerId) {
  const customer = await customerRepository.findById(customerId);
  if (!customer) throw ApiError.notFound('Customer not found');
  return customerItemRepository.findByCustomer(customerId);
}

async function replaceMappedItems(customerId, itemIds, req) {
  const customer = await customerRepository.findById(customerId);
  if (!customer) throw ApiError.notFound('Customer not found');

  const before = await customerItemRepository.findByCustomer(customerId);
  const after = await customerItemRepository.replaceForCustomer(customerId, itemIds, req.user.id);

  await auditService.fromRequest(req, {
    action: 'UPDATE',
    module: 'customer_item_mapping',
    recordId: customerId,
    oldValue: { itemIds: before.map((r) => r.item_id) },
    newValue: { itemIds: after.map((r) => r.item_id) },
  });
  return after;
}

module.exports = { getMappedItems, replaceMappedItems };
