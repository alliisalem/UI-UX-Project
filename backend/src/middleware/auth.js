/**
 * Runs before protected controllers (FR-02, NFR-03):
 *   authenticate  checks the Bearer token and puts the logged-in user on req.user
 *   requireRole   only lets a patient or an admin through
 */
const Auth = require('../models/auth.model');
const { HttpError } = require('../errors');

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    req.token = header.startsWith('Bearer ') ? header.slice(7) : null;
    req.user = await Auth.userFromToken(req.token);
    next();
  } catch (e) {
    next(e);
  }
}

const requireRole = (role) => (req, res, next) =>
  req.user && req.user.role === role ? next() : next(new HttpError(403, 'You do not have permission to do that.'));

module.exports = { authenticate, requireRole };
