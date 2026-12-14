/** Patient pages: profile, checks, history → profile and assessment controllers */
const express = require('express');
const { asyncHandler: h } = require('../middleware/errorHandler');
const { authenticate, requireRole } = require('../middleware/auth');
const profile = require('../controllers/profile.controller');
const assessment = require('../controllers/assessment.controller');

const router = express.Router();
const patientOnly = [authenticate, requireRole('patient')];

router.get('/symptoms', authenticate, h(assessment.activeSymptoms));

router.get('/profile', patientOnly, h(profile.show));
router.put('/profile', patientOnly, h(profile.update));

router.post('/assessments', patientOnly, h(assessment.start));
router.get('/assessments', patientOnly, h(assessment.list));
router.get('/assessments/:id', patientOnly, h(assessment.show));
router.post('/assessments/:id/submit', patientOnly, h(assessment.submit));

module.exports = router;
