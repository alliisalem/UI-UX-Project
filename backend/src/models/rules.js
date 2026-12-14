/**
 * Rules shared with the browser (frontend/js/models/), so both sides check
 * answers in exactly the same way:
 *   catalogue      symptoms, categories, conditions, advice
 *   questionnaire  which questions to ask (FR-05)
 *   validation     checks on answers (FR-06)
 *   safety         urgent warning-sign rules (FR-07)
 */
const path = require('path');
const dir = path.join(__dirname, '..', '..', '..', 'frontend', 'js', 'models');

module.exports = {
  catalogue: require(path.join(dir, 'catalogue.js')),
  questionnaire: require(path.join(dir, 'questionnaire.js')),
  validation: require(path.join(dir, 'validation.js')),
  safety: require(path.join(dir, 'safety.js')),
};
