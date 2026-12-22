const router = require('express').Router();
const controller = require('../../controllers/coilLookup.controller');
const { authenticate } = require('../../middleware/auth');
const { requirePermission } = require('../../middleware/rbac');
const { PERMISSIONS } = require('../../config/constants');

router.use(authenticate);

// Two segments, so it can never be mistaken for a coil number by the route below.
router.get('/options/grades', requirePermission(PERMISSIONS.PLANNING_PRODUCE), controller.grades);
router.get('/:coilNo', requirePermission(PERMISSIONS.PLANNING_PRODUCE), controller.lookup);

module.exports = router;
