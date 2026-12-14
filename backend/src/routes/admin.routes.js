/** Admin dashboard → controllers/admin.controller.js (administrators only) */
const express = require('express');
const { asyncHandler: h } = require('../middleware/errorHandler');
const { authenticate, requireRole } = require('../middleware/auth');
const admin = require('../controllers/admin.controller');

const router = express.Router();
router.use('/admin', authenticate, requireRole('admin'));

router.get('/admin/overview', h(admin.overview));

router.get('/admin/accounts', h(admin.listAccounts));
router.patch('/admin/accounts/:id', h(admin.updateAccount));

router.get('/admin/symptoms', h(admin.listSymptoms));
router.post('/admin/symptoms', h(admin.createSymptom));
router.put('/admin/symptoms/:id', h(admin.updateSymptom));
router.patch('/admin/symptoms/:id/status', h(admin.setSymptomStatus));

router.get('/admin/models', h(admin.listModels));
router.post('/admin/models', h(admin.createModel));
router.put('/admin/models/:id', h(admin.updateModel));
router.post('/admin/models/:id/activate', h(admin.activateModel));

module.exports = router;
