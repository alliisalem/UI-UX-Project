/**
 * ANSWERS MODEL: the patient's answers while they fill in the questionnaire,
 * and the rules for changing them (FR-05, FR-06).
 *
 *   const answers = TudieAnswers.create(draft);
 *   answers.setCategory('injury');
 *   answers.errorsForStep(1, activeCodes);
 */
(function () {
  'use strict';
  const Q = window.TudieQuestionnaire;
  const V = window.TudieValidation;

  const STEPS = ['Problem', 'Symptoms', 'Details', 'Safety', 'Review'];

  /** Which validation fields belong to which step. */
  const STEP_FIELDS = [
    (f) => ['category', 'body_area', 'description'].includes(f),
    (f) => f === 'symptoms' || f.startsWith('symptoms.'),
    (f) => f.startsWith('followups.') || ['duration', 'pain_level', 'consistency'].includes(f),
    (f) => f.startsWith('warnings.'),
    () => true,
  ];

  function create(draft = {}) {
    const a = {
      category: null, body_area: null, description: draft.description || '',
      symptoms: [], followups: {}, warnings: {}, duration: null,
      pain_level: Number.isInteger(draft.pain_level) ? draft.pain_level : null,
    };

    return {
      /** The plain answers object sent to the API. */
      data: () => a,

      /** Changing the problem type clears answers that only made sense for the old one. */
      setCategory(category) {
        if (a.category === category) return false;
        a.category = category;
        const allowed = new Set(Q.SYMPTOM_STEP[category]);
        a.symptoms = a.symptoms.filter((s) => allowed.has(s.code));
        a.followups = {};
        a.body_area = null;
        const common = new Set(Q.warningsFor('none', {}).map((w) => w.code));
        a.warnings = Object.fromEntries(Object.entries(a.warnings).filter(([k]) => common.has(k)));
        return true;
      },
      setBodyArea(v) { a.body_area = v; },
      setDescription(v) { a.description = v; },
      setSymptom(code, selected) {
        if (selected && !a.symptoms.some((s) => s.code === code)) a.symptoms.push({ code, severity: null });
        if (!selected) a.symptoms = a.symptoms.filter((s) => s.code !== code);
      },
      setSeverity(code, severity) { const s = a.symptoms.find((x) => x.code === code); if (s) s.severity = severity; },
      setFollowup(id, value) { a.followups[id] = value; },
      setDuration(v) { a.duration = v; },
      setPain(v) { a.pain_level = Number(v); },
      setWarning(code, yes) { a.warnings[code] = yes; },

      /** Errors for one step (0–4). Uses the same validation the server runs. */
      errorsForStep(step, activeCodes) {
        return V.validateAssessment(a, { activeCodes }).errors.filter((e) => STEP_FIELDS[step](e.field));
      },
      /** All errors, plus the first step that has any. */
      check(activeCodes) {
        const errors = V.validateAssessment(a, { activeCodes }).errors;
        return { errors, step: firstStepWith(errors) };
      },
    };
  }

  /** The first step whose fields appear in this error list (0 if none). */
  function firstStepWith(errors) {
    return Math.max(0, STEP_FIELDS.findIndex((fn) => (errors || []).some((e) => fn(e.field))));
  }
  const fieldsOfStep = (step, errors) => (errors || []).filter((e) => STEP_FIELDS[step](e.field));

  window.TudieAnswers = { STEPS, create, firstStepWith, fieldsOfStep };
})();
