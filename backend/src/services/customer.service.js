const customerRepository = require('../repositories/customer.repository');
const { parsePagination, buildMeta } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');
const auditService = require('./audit.service');

async function list(query) {
  const activeOnly = query.activeOnly !== 'false';
  if (query.page || query.pageSize) {
    const { page, pageSize, limit, offset } = parsePagination(query);
    const { rows, total } = await customerRepository.findAll({ activeOnly, search: query.search, limit, offset });
    return { rows, meta: buildMeta({ page, pageSize, total }) };
  }
  // No pagination requested (e.g. a picker dropdown) - return every matching row, unpaged.
  const { rows } = await customerRepository.findAll({ activeOnly, search: query.search });
  return { rows };
}

async function create(data, req) {
  const existing = await customerRepository.findByCode(data.customerCode);
  if (existing) throw ApiError.conflict(`Customer code "${data.customerCode}" already exists`);
  const customer = await customerRepository.create({ ...data, createdBy: req.user.id });
  await auditService.fromRequest(req, { action: 'CREATE', module: 'customer', recordId: customer.id, newValue: customer });
  return customer;
}

async function update(id, data, req) {
  const existing = await customerRepository.findById(id);
  if (!existing) throw ApiError.notFound('Customer not found');
  const updated = await customerRepository.update(id, data, req.user.id);
  await auditService.fromRequest(req, { action: 'UPDATE', module: 'customer', recordId: id, oldValue: existing, newValue: updated });
  return updated;
}

async function remove(id, req) {
  const existing = await customerRepository.findById(id);
  if (!existing) throw ApiError.notFound('Customer not found');
  await customerRepository.deactivate(id, req.user.id);
  await auditService.fromRequest(req, { action: 'DELETE', module: 'customer', recordId: id, oldValue: existing });
}

module.exports = { list, create, update, remove };
