const router = require('express').Router();
const controller = require('../../controllers/rawData.controller');

// Deliberately unauthenticated - this is meant to be called by an external device/gateway, and
// this codebase has no API-key-style auth to issue one instead of a user JWT (every other routes
// file gates on authenticate + a permission - see e.g. qualityReportTemplates.routes.js). Whatever
// reaches raw_data this way still only ever gets consumed by jsonDataSource.service.js's poller -
// a row that doesn't match mqttProductionMessageSchema is left unprocessed (is_processed stays 0,
// see mqttProduction.service.js#processMessage), never acted on.
router.post('/', controller.ingest);

module.exports = router;
