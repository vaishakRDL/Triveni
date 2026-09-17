const router = require('express').Router();
const controller = require('../../controllers/customerItem.controller');
const { authenticate } = require('../../middleware/auth');
const { requirePermission } = require('../../middleware/rbac');
const validate = require('../../middleware/validate');
const { PERMISSIONS } = require('../../config/constants');
const { replaceMappedItemsSchema } = require('../../validators/customerItem.validator');

router.use(authenticate);

router.get('/:customerId', requirePermission(PERMISSIONS.MASTER_DATA_VIEW, PERMISSIONS.MASTER_DATA_MANAGE), controller.list);
router.put(
  '/:customerId',
  requirePermission(PERMISSIONS.MASTER_DATA_MANAGE),
  validate(replaceMappedItemsSchema),
  controller.replace
);

module.exports = router;
