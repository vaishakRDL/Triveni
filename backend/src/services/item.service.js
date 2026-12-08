const itemRepository = require('../repositories/item.repository');
const { parsePagination, buildMeta } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');
const auditService = require('./audit.service');
const { formatDimensions } = require('../utils/dimensions');

async function list(query) {
  const { page, pageSize, limit, offset } = parsePagination(query);
  const activeOnly = query.activeOnly !== 'false';
  const { rows, total } = await itemRepository.findAll({ activeOnly, search: query.search, limit, offset });
  return { rows, meta: buildMeta({ page, pageSize, total }) };
}

async function create(data, req) {
  const existing = await itemRepository.findByCode(data.itemCode, data);
  if (existing) {
    const dims = formatDimensions(data);
    throw ApiError.conflict(`Item "${data.itemCode}"${dims ? ` (${dims})` : ''} already exists`);
  }
  const item = await itemRepository.create(data);
  await auditService.fromRequest(req, { action: 'CREATE', module: 'item', recordId: item.id, newValue: item });
  return item;
}

async function update(id, data, req) {
  const existing = await itemRepository.findById(id);
  if (!existing) throw ApiError.notFound('Item not found');
  const updated = await itemRepository.update(id, data);
  await auditService.fromRequest(req, { action: 'UPDATE', module: 'item', recordId: id, oldValue: existing, newValue: updated });
  return updated;
}

async function remove(id, req) {
  const existing = await itemRepository.findById(id);
  if (!existing) throw ApiError.notFound('Item not found');
  await itemRepository.deactivate(id);
  await auditService.fromRequest(req, { action: 'DELETE', module: 'item', recordId: id, oldValue: existing });
}

module.exports = { list, create, update, remove };
