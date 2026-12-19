const router = require('express').Router();
const controller = require('../../controllers/chatbot.controller');
const { authenticate } = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const { askSchema } = require('../../validators/chatbot.validator');

// Any signed-in user can talk to the assistant; what data it reveals is filtered per topic by the
// user's own permissions inside chatbot.service.js (same permission codes as the REST routes).
router.use(authenticate);

router.get('/suggestions', controller.suggestions);
router.post('/ask', validate(askSchema), controller.ask);

module.exports = router;
