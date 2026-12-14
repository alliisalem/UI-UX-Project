/**
 * PROFILE CONTROLLER: the patient's own details (FR-03).
 */
const Account = require('../models/account.model');

module.exports = {
  // GET /api/profile
  async show(req, res) {
    res.json(await Account.getProfile(req.user.account_id));
  },
  // PUT /api/profile
  async update(req, res) {
    res.json(await Account.saveProfile(req.user.account_id, req.body));
  },
};
