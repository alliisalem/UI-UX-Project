/*
 * Tudie – assessment validation (FR-06, NFR-10).
 * The browser uses it for instant feedback; the Express API runs the SAME
 * checks again before accepting a submission (never trust the client).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./catalogue'), require('./questionnaire'));
  else root.TudieValidation = factory(root.TudieCatalogue, root.TudieQuestionnaire);
})(typeof self !== 'undefined' ? self : this, function (CAT, Q) {
  'use strict';

  const DURATIONS = CAT.durations.map((d) => d.code);
  const MAX_DESCRIPTION = 500;

  /**
   * @param {object} a  raw answers from the client
   * @param {object} [opts] { activeCodes: Set<string> } – symptom codes currently active in the catalogue
   * @returns {{valid:boolean, errors:{field:string,message:string}[], rows?:object[], clean?:object}}
   */
  function validateAssessment(a, opts) {
    const errors = [];
    const err = (field, message) => errors.push({ field, message });
    a = a && typeof a === 'object' ? a : {};
    const activeCodes = opts && opts.activeCodes;

    // Step 1 – main complaint
    if (!a.category) err('category', 'Please choose what your main problem is.');
    else if (!CAT.categories[a.category]) err('category', 'That type of problem is not supported yet.');
    if (a.description != null && typeof a.description !== 'string') err('description', 'Description must be text.');
    else if ((a.description || '').length > MAX_DESCRIPTION) err('description', `Please keep the description under ${MAX_DESCRIPTION} characters.`);
    if (a.category === 'injury' && a.body_area && !Q.BODY_AREAS.some((b) => b.value === a.body_area)) err('body_area', 'Please choose a body area from the list.');
    if (a.category === 'injury' && !a.body_area) err('body_area', 'Please choose where the injury is.');

    if (errors.length) return { valid: false, errors };

    // Step 2 – symptoms
    const allowed = new Set(Q.SYMPTOM_STEP[a.category]);
    const symptoms = Array.isArray(a.symptoms) ? a.symptoms : [];
    if (!Array.isArray(a.symptoms) || symptoms.length === 0) err('symptoms', 'Select at least one symptom.');
    const seen = new Set();
    symptoms.forEach((s) => {
      if (!s || !allowed.has(s.code)) return err('symptoms', 'One of the selected symptoms is not valid for this problem.');
      if (activeCodes && !activeCodes.has(s.code)) return err(`symptoms.${s.code}`, 'This symptom is no longer available. Please remove it.');
      if (seen.has(s.code)) return err(`symptoms.${s.code}`, 'A symptom was selected twice.');
      seen.add(s.code);
      if (!CAT.severities.includes(s.severity)) err(`symptoms.${s.code}`, 'Choose how bad this symptom is (mild, moderate or severe).');
    });

    // Step 3 – details
    Q.followUpsFor(a.category, a).forEach((q) => {
      const v = (a.followups || {})[q.id];
      if (v == null || v === '') err(`followups.${q.id}`, 'Please answer this question.');
      else if (!q.options.some((o) => o.value === v)) err(`followups.${q.id}`, 'Please choose one of the listed answers.');
    });
    if (!DURATIONS.includes(a.duration)) err('duration', 'Please tell us how long you have had this.');
    const pain = a.pain_level;
    if (pain === '' || pain == null) err('pain_level', 'Please rate your pain from 0 to 10.');
    else if (!Number.isInteger(Number(pain)) || typeof pain === 'boolean' || Number(pain) < 0 || Number(pain) > 10) err('pain_level', 'Pain must be a whole number from 0 to 10.');

    // Step 4 – warning signs: every shown question needs an explicit yes/no
    Q.warningsFor(a.category, a).forEach((w) => {
      const v = (a.warnings || {})[w.code];
      if (v !== true && v !== false) err(`warnings.${w.code}`, 'Please answer yes or no.');
    });

    // Consistency checks
    if (Number(pain) === 0 && symptoms.some((s) => s.severity === 'severe')) {
      err('consistency', 'You rated a symptom as severe but your pain as 0. Please check your answers.');
    }
    if (a.category === 'injury' && (a.followups || {}).inj_mech === 'gradual' && a.duration === 'lt_1d') {
      err('consistency', 'You said the pain built up over weeks, but also that it started less than a day ago. Please check.');
    }

    if (errors.length) return { valid: false, errors };

    const clean = {
      category: a.category,
      description: (a.description || '').trim(),
      body_area: a.category === 'injury' ? a.body_area : null,
      symptoms: symptoms.map((s) => ({ code: s.code, severity: s.severity })),
      followups: Object.fromEntries(Q.followUpsFor(a.category, a).map((q) => [q.id, a.followups[q.id]])),
      warnings: Object.fromEntries(Q.warningsFor(a.category, a).map((w) => [w.code, a.warnings[w.code]])),
      duration: a.duration,
      pain_level: Number(pain),
    };
    return { valid: true, errors: [], clean, rows: Q.toSymptomRows(clean) };
  }

  /** Text stored in Assessment.main_complaint */
  function mainComplaintText(clean) {
    const parts = [CAT.categories[clean.category].label];
    if (clean.body_area) parts.push(Q.BODY_AREAS.find((b) => b.value === clean.body_area).label);
    return parts.join(' — ') + (clean.description ? `: ${clean.description}` : '');
  }

  /** Features sent to the ML service (warning signs are never sent). */
  function toModelFeatures(clean, rows) {
    return {
      category: clean.category,
      pain_level: clean.pain_level,
      duration: clean.duration,
      symptoms: rows.filter((r) => !r.code.startsWith('wf_')).map((r) => ({ code: r.code, severity: r.severity })),
    };
  }

  /** Next-step level for a model result (escalated by long duration / high pain). */
  function resultGuidance(conditionKey, clean) {
    const c = CAT.conditions[conditionKey];
    let level = c.urgency;
    const longRunning = ['1_4w', 'gt_4w'].includes(clean.duration);
    if (clean.pain_level >= 8 || (longRunning && level === 'self_care')) level = 'soon';
    return { urgency_level: level, advice: c.advice.join('\n') };
  }

  return { validateAssessment, mainComplaintText, toModelFeatures, resultGuidance, MAX_DESCRIPTION };
});
