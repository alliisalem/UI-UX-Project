/**
 * HEALTH CONTROLLER: lets the website (and you) check the server is running.
 */
const Prediction = require('../models/prediction.model');

module.exports = {
  // GET /api/health
  async check(req, res) {
    res.json({ status: 'ok', service: 'tudie-api', ml_service: (await Prediction.isUp()) ? 'up' : 'down' });
  },
};
