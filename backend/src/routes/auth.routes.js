/** Login, registration, sessions and passwords → controllers/auth.controller.js */
const express = require('express');
const { asyncHandler: h } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');
const { loginLimiter, signupLimiter, resetLimiter } = require('../middleware/rateLimit');
const auth = require('../controllers/auth.controller');

const router = express.Router();

router.post('/auth/register', signupLimiter, h(auth.register));
router.post('/auth/login', loginLimiter, h(auth.login));
router.post('/auth/refresh', h(auth.refresh));
router.post('/auth/forgot', resetLimiter, h(auth.forgotPassword));
router.post('/auth/reset', resetLimiter, h(auth.resetPassword));

router.post('/auth/logout', authenticate, h(auth.logout));
router.get('/me', authenticate, h(auth.me));
router.put('/auth/password', authenticate, loginLimiter, h(auth.changePassword));

module.exports = router;
