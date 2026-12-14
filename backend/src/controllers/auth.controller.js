/**
 * AUTH CONTROLLER: register, log in, sessions and passwords.
 * Each function reads the request, asks the auth model, and sends the reply.
 */
const Auth = require('../models/auth.model');
const Account = require('../models/account.model');

module.exports = {
  // POST /api/auth/register (FR-01)
  async register(req, res) {
    res.status(201).json(await Auth.registerPatient(req.body || {}));
  },
  // POST /api/auth/login (FR-02)
  async login(req, res) {
    res.json(await Auth.logIn((req.body || {}).email, (req.body || {}).password));
  },
  // POST /api/auth/refresh
  async refresh(req, res) {
    res.json(await Auth.refreshSession((req.body || {}).refresh_token));
  },
  // POST /api/auth/logout (FR-02)
  async logout(req, res) {
    await Auth.signOut(req.token);
    res.json({ ok: true });
  },
  // GET /api/me
  me(req, res) {
    res.json(Account.toPublicUser(req.user, req.user.role));
  },
  // POST /api/auth/forgot
  async forgotPassword(req, res) {
    res.json(await Auth.sendPasswordReset((req.body || {}).email));
  },
  // POST /api/auth/reset
  async resetPassword(req, res) {
    res.json(await Auth.resetPassword((req.body || {}).access_token, (req.body || {}).password));
  },
  // PUT /api/auth/password
  async changePassword(req, res) {
    res.json(await Auth.changePassword(req.user, (req.body || {}).current_password, (req.body || {}).new_password));
  },
};
