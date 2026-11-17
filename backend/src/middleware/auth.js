const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const userRepository = require('../repositories/user.repository');

const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized('Missing or invalid Authorization header');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwt.secret);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired token');
  }

  const user = await userRepository.findById(payload.id);
  if (!user || user.status !== 'Active') {
    throw ApiError.unauthorized('This account is no longer active. Please contact your administrator.');
  }

  const permissions = await userRepository.getPermissionCodesForRole(user.role_id);
  req.user = { ...payload, roleId: user.role_id, roleCode: user.role_code, permissions };
  next();
});

module.exports = { authenticate };
