const router = require('express').Router();
const controller = require('../../controllers/qualityReportTemplate.controller');
const { authenticate } = require('../../middleware/auth');
const { requirePermission } = require('../../middleware/rbac');
const validate = require('../../middleware/validate');
const { PERMISSIONS } = require('../../config/constants');
const { reportTemplateSchema, previewSchema } = require('../../validators/qualityReportTemplate.validator');

router.use(authenticate);

router.get('/', requirePermission(PERMISSIONS.QUALITY_VIEW), controller.list);
router.get('/field-sources', requirePermission(PERMISSIONS.QUALITY_VIEW), controller.fieldSources);
router.get('/:id', requirePermission(PERMISSIONS.QUALITY_VIEW), controller.getById);
router.post('/', requirePermission(PERMISSIONS.QUALITY_MANAGE), validate(reportTemplateSchema), controller.create);
router.put('/:id', requirePermission(PERMISSIONS.QUALITY_MANAGE), validate(reportTemplateSchema), controller.update);
router.delete('/:id', requirePermission(PERMISSIONS.QUALITY_MANAGE), controller.remove);
router.post('/preview', requirePermission(PERMISSIONS.QUALITY_MANAGE), validate(previewSchema), controller.preview);

module.exports = router;
