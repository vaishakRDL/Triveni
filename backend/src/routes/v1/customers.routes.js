const router = require('express').Router();
const controller = require('../../controllers/customer.controller');
const { authenticate } = require('../../middleware/auth');
const { requirePermission } = require('../../middleware/rbac');
const validate = require('../../middleware/validate');
const { PERMISSIONS } = require('../../config/constants');
const { createCustomerSchema, updateCustomerSchema } = require('../../validators/customer.validator');

router.use(authenticate);

router.get('/', requirePermission(PERMISSIONS.MASTER_DATA_VIEW, PERMISSIONS.MASTER_DATA_MANAGE), controller.list);
router.post('/', requirePermission(PERMISSIONS.MASTER_DATA_MANAGE), validate(createCustomerSchema), controller.create);
router.put('/:id', requirePermission(PERMISSIONS.MASTER_DATA_MANAGE), validate(updateCustomerSchema), controller.update);
router.delete('/:id', requirePermission(PERMISSIONS.MASTER_DATA_MANAGE), controller.remove);

module.exports = router;
