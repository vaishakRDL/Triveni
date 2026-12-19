const router = require('express').Router();
const controller = require('../../controllers/report.controller');
const { authenticate } = require('../../middleware/auth');
const { requirePermission } = require('../../middleware/rbac');
const { PERMISSIONS } = require('../../config/constants');

// Reports module - see services/report.service.js. Every endpoint takes the same filters:
// from, to (YYYY-MM-DD), groupBy (shift | day | week), machineIds, shiftIds (comma-separated).
router.use(authenticate, requirePermission(PERMISSIONS.REPORT_VIEW));

router.get('/options', controller.options);
router.get('/production', controller.production);
router.get('/runtime', controller.runtime);
router.get('/machine-drilldown', controller.machineDrilldown);
router.get('/:type/export', controller.exportReport); // ?format=xlsx | pdf

module.exports = router;
