const router = require('express').Router();
const controller = require('../../controllers/coil.controller');
const { authenticate } = require('../../middleware/auth');
const { requirePermission } = require('../../middleware/rbac');
const { PERMISSIONS } = require('../../config/constants');

// Coil Consumption & Tracking (raw material stock) - see services/coilStock.service.js.
router.use(authenticate);

router.get('/options', requirePermission(PERMISSIONS.COIL_VIEW), controller.options);
router.get('/report', requirePermission(PERMISSIONS.COIL_VIEW), controller.report);
router.get('/report/export', requirePermission(PERMISSIONS.COIL_VIEW), controller.exportReport); // ?format=xlsx | pdf
router.get('/:id/trace', requirePermission(PERMISSIONS.COIL_VIEW), controller.trace);
router.post('/:id/additional-stock', requirePermission(PERMISSIONS.COIL_MANAGE), controller.addStock);
router.patch('/:id/location', requirePermission(PERMISSIONS.COIL_MANAGE), controller.setLocation); // { locationId | null }

module.exports = router;
