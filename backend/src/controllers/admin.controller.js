/**
 * ADMIN CONTROLLER: accounts, symptom catalogue and ML models (FR-11 – FR-14).
 */
const Account = require('../models/account.model');
const Symptom = require('../models/symptom.model');
const MlModel = require('../models/mlModel.model');
const AssessmentData = require('../models/assessment.data');

module.exports = {
  // GET /api/admin/overview — the four numbers at the top of the admin page
  async overview(req, res) {
    const [counts, assessments, activeSymptoms, activeModel] = await Promise.all([
      Account.counts(), AssessmentData.countSubmitted(), Symptom.countActive(), MlModel.findActive(),
    ]);
    res.json({ ...counts, assessments, active_symptoms: activeSymptoms, active_model: activeModel ? activeModel.model_name : null });
  },

  // FR-11 accounts
  async listAccounts(req, res) {
    res.json(await Account.listForAdmin());
  },
  async updateAccount(req, res) {
    res.json(await Account.updateAsAdmin(req.user.account_id, req.params.id, req.body || {}));
  },

  // FR-12 symptom catalogue
  async listSymptoms(req, res) {
    res.json(await Symptom.listAll());
  },
  async createSymptom(req, res) {
    res.status(201).json(await Symptom.add(req.body));
  },
  async updateSymptom(req, res) {
    res.json(await Symptom.edit(req.params.id, req.body));
  },
  async setSymptomStatus(req, res) {
    res.json(await Symptom.setActive(req.params.id, (req.body || {}).is_active));
  },

  // FR-13 / FR-14 ML models and their recorded metrics
  async listModels(req, res) {
    res.json(await MlModel.list());
  },
  async createModel(req, res) {
    res.status(201).json(await MlModel.register(req.body, req.user.account_id));
  },
  async updateModel(req, res) {
    res.json(await MlModel.edit(req.params.id, req.body));
  },
  async activateModel(req, res) {
    res.json(await MlModel.setActive(req.params.id, (req.body || {}).is_active !== false));
  },
};
