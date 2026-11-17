const router = require('express').Router();
const controller = require('../../controllers/qualityObservation.controller');
const { authenticate } = require('../../middleware/auth');
const { requirePermission } = require('../../middleware/rbac');
const validate = require('../../middleware/validate');
const { PERMISSIONS } = require('../../config/constants');
const { raiseObservationSchema, transitionStatusSchema, correctiveActionSchema } = require('../../validators/qualityObservation.validator');

router.use(authenticate);

router.get('/', requirePermission(PERMISSIONS.QUALITY_VIEW), controller.list);
router.get('/:id', requirePermission(PERMISSIONS.QUALITY_VIEW), controller.getById);

router.post('/', requirePermission(PERMISSIONS.QUALITY_INSPECT), validate(raiseObservationSchema), controller.raise);
router.post('/:id/status', requirePermission(PERMISSIONS.QUALITY_INSPECT), validate(transitionStatusSchema), controller.transitionStatus);
router.post(
  '/:id/corrective-action',
  requirePermission(PERMISSIONS.QUALITY_INSPECT),
  validate(correctiveActionSchema),
  controller.addCorrectiveAction
);

module.exports = router;
