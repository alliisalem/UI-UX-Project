/**
 * ASSESSMENT CONTROLLER: a patient's checks (FR-04 to FR-10, FR-15).
 */
const Assessment = require('../models/assessment.model');
const Symptom = require('../models/symptom.model');

module.exports = {
  // POST /api/assessments (FR-04)
  async start(req, res) {
    res.status(201).json(await Assessment.start(req.user));
  },
  // POST /api/assessments/:id/submit (FR-05 – FR-08, FR-15)
  async submit(req, res) {
    res.json(await Assessment.submit(req.user, req.params.id, req.body));
  },
  // GET /api/assessments (FR-10)
  async list(req, res) {
    res.json(await Assessment.list(req.user));
  },
  // GET /api/assessments/:id (FR-09)
  async show(req, res) {
    res.json(await Assessment.get(req.user, req.params.id));
  },
  // GET /api/symptoms — the active catalogue the questionnaire may offer
  async activeSymptoms(req, res) {
    res.json(await Symptom.listActive());
  },
};
