const router = require('express').Router();
const controller = require('../../controllers/item.controller');
const { authenticate } = require('../../middleware/auth');
const { requirePermission } = require('../../middleware/rbac');
const validate = require('../../middleware/validate');
const { PERMISSIONS } = require('../../config/constants');
const { createItemSchema, updateItemSchema } = require('../../validators/item.validator');

router.use(authenticate);

// GET stays open to the pre-existing view permissions too (ItemSizeField's picker on the
// Inventory stock-action dialogs, and anywhere else already listing items) so nobody who could
// already see this list loses access now that master_data.view is the intended permission for it.
router.get(
  '/',
  requirePermission(PERMISSIONS.MASTER_DATA_VIEW, PERMISSIONS.MASTER_DATA_MANAGE, PERMISSIONS.PRODUCTION_PLAN_VIEW, PERMISSIONS.MACHINE_VIEW),
  controller.list
);
// MACHINE_MANAGE kept alongside master_data.manage on write actions for the same backward-
// compatibility reason - POST here previously required only MACHINE_MANAGE.
router.post(
  '/',
  requirePermission(PERMISSIONS.MASTER_DATA_MANAGE, PERMISSIONS.MACHINE_MANAGE),
  validate(createItemSchema),
  controller.create
);
router.put(
  '/:id',
  requirePermission(PERMISSIONS.MASTER_DATA_MANAGE, PERMISSIONS.MACHINE_MANAGE),
  validate(updateItemSchema),
  controller.update
);
router.delete('/:id', requirePermission(PERMISSIONS.MASTER_DATA_MANAGE, PERMISSIONS.MACHINE_MANAGE), controller.remove);

module.exports = router;
