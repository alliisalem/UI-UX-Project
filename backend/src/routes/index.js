/**
 * ROUTES: which URL goes to which controller. Everything here is under /api.
 */
const express = require('express');
const { asyncHandler: h } = require('../middleware/errorHandler');
const health = require('../controllers/health.controller');

const router = express.Router();

router.get('/health', h(health.check));
router.use(require('./auth.routes'));
router.use(require('./patient.routes'));
router.use(require('./admin.routes'));

module.exports = router;
