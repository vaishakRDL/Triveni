const router = require('express').Router();
const authController = require('../../controllers/auth.controller');
const { authenticate } = require('../../middleware/auth');
const { authLimiter } = require('../../middleware/rateLimiter');
const validate = require('../../middleware/validate');
const { loginSchema, forgotPasswordSchema, resetPasswordSchema, verifyPasswordSchema } = require('../../validators/auth.validator');

router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/refresh', authLimiter, authController.refresh);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), authController.resetPassword);
router.get('/me', authenticate, authController.me);
// Step-up re-auth for sensitive screens (System Configuration) - confirms the logged-in user's
// own password again, rate-limited the same as login since it's an equally attractive brute-force
// target.
router.post('/verify-password', authenticate, authLimiter, validate(verifyPasswordSchema), authController.verifyPassword);

module.exports = router;
