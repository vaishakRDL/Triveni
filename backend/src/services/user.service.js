const bcrypt = require('bcryptjs');
const userRepository = require('../repositories/user.repository');
const roleRepository = require('../repositories/role.repository');
const { parsePagination, buildMeta } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');
const auditService = require('./audit.service');
const { ROLES } = require('../config/constants');
// Required lazily inside resetPassword (not at module load) to avoid a require cycle -
// auth.service.js doesn't import user.service.js, but keeping the require local here makes that
// non-dependency explicit rather than relying on Node's module cache to paper over it.

async function list(query) {
  const { page, pageSize, limit, offset } = parsePagination(query);
  const { rows, total } = await userRepository.findAll({ search: query.search, status: query.status, limit, offset });
  return { rows, meta: buildMeta({ page, pageSize, total }) };
}

/** SUPER_ADMIN is deliberately left out of the Role dropdown on User creation/edit
 * (role.repository.js#findActive), but that alone only stops the normal UI path - nothing else
 * checked the roleId a request actually sends, so a direct API call could still hand it out.
 * Provisioning that role is out-of-band only (see migration 045's own doc comment). */
async function assertAssignableRole(roleId) {
  const role = await roleRepository.findById(roleId);
  if (!role) throw ApiError.badRequest('Invalid role');
  if (role.role_code === ROLES.SUPER_ADMIN) {
    throw ApiError.badRequest('The Super Administrator role cannot be assigned here.');
  }
}

async function create(data, req) {
  const existing = await userRepository.findByEmail(data.email);
  if (existing) throw ApiError.conflict(`A user with email "${data.email}" already exists`);
  await assertAssignableRole(data.roleId);
  const passwordHash = await bcrypt.hash(data.password, 10);
  const user = await userRepository.create({
    fullName: data.fullName,
    email: data.email,
    passwordHash,
    roleId: data.roleId,
    createdBy: req.user.id,
  });
  await auditService.fromRequest(req, { action: 'CREATE', module: 'user', recordId: user.id, newValue: { email: user.email } });
  return user;
}

async function update(id, data, req) {
  const existing = await userRepository.findById(id);
  if (!existing) throw ApiError.notFound('User not found');
  await assertAssignableRole(data.roleId);
  const updated = await userRepository.update(id, { fullName: data.fullName, roleId: data.roleId }, req.user.id);
  await auditService.fromRequest(req, {
    action: 'UPDATE',
    module: 'user',
    recordId: id,
    oldValue: { fullName: existing.full_name, roleId: existing.role_id },
    newValue: { fullName: updated.full_name, roleId: updated.role_id },
  });
  return updated;
}

async function setStatus(id, status, req) {
  const existing = await userRepository.findById(id);
  if (!existing) throw ApiError.notFound('User not found');
  if (id === req.user.id && status !== 'Active') {
    throw ApiError.badRequest('You cannot deactivate your own account');
  }
  const updated = await userRepository.updateStatus(id, status, req.user.id);
  await auditService.fromRequest(req, {
    action: 'STATUS_CHANGE',
    module: 'user',
    recordId: id,
    oldValue: { status: existing.status },
    newValue: { status },
  });
  return updated;
}

/** Admin-triggered "send this user a password reset link" - reuses the exact same token/email
 * flow a user gets from Forgot Password on the login screen (30-min single-use link), rather than
 * inventing a second reset mechanism. Requires auth.service lazily to sidestep a require cycle. */
async function resetPassword(id, req) {
  const existing = await userRepository.findById(id);
  if (!existing) throw ApiError.notFound('User not found');
  const authService = require('./auth.service');
  return authService.forgotPassword(existing.email, req);
}

module.exports = { list, create, update, setStatus, resetPassword };
