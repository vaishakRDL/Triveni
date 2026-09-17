const router = require('express').Router();
const controller = require('../../controllers/systemSetting.controller');
const { authenticate } = require('../../middleware/auth');
const { requirePermission, requireRole } = require('../../middleware/rbac');
const validate = require('../../middleware/validate');
const { PERMISSIONS, ROLES } = require('../../config/constants');
const { setDataSourceSchema } = require('../../validators/systemSetting.validator');

router.use(authenticate);

// Hard-restricted to the SUPER_ADMIN role itself - a tier above ADMIN, not just whoever holds
// system_settings.* - controlling which live data source feeds production readings is exactly the
// kind of lever that shouldn't become delegable just because someone granted the permission to
// another role from Role & Permission Management, and shouldn't be reachable by every ADMIN
// account either. requirePermission stays alongside it (defense in depth, and it's what actually
// shows/hides the System tab client-side) but requireRole is the real gate.
router.use(requireRole(ROLES.SUPER_ADMIN));

router.get(
  '/data-source',
  requirePermission(PERMISSIONS.SYSTEM_SETTINGS_VIEW, PERMISSIONS.SYSTEM_SETTINGS_MANAGE),
  controller.getDataSourceStatus
);
router.put(
  '/data-source',
  requirePermission(PERMISSIONS.SYSTEM_SETTINGS_MANAGE),
  validate(setDataSourceSchema),
  controller.setDataSource
);

module.exports = router;
