/**
 * ASSESSMENT MODEL: what happens to a patient's assessment (SRS Figures 3 and 5).
 *
 *   start   create the record when the questionnaire opens (FR-04)
 *   submit  validate (FR-06) → save answers (FR-15) → check warning signs (FR-07)
 *           → if none, ask the active ML model (FR-08) → save the result (FR-15, NFR-11)
 *   list    the patient's own history (FR-10)
 *   get     one assessment with its result (FR-09)
 *
 * Database queries are in assessment.data.js. The parts this model depends on
 * are passed in, so tests can run it with fakes and no database.
 */
const { HttpError } = require('../errors');
const { PredictionUnavailable } = require('./prediction.model');
const { validation: V, safety: S, catalogue: CAT } = require('./rules');

function createAssessmentModel({ assessments, symptoms, models, predictor }) {
  async function start(user) {
    const a = await assessments.create(user.account_id);
    return { assessment_id: a.assessment_id, status: a.status };
  }

  async function submit(user, assessmentId, answers) {
    const a = await assessments.findOwned(assessmentId, user.account_id);
    if (!a) throw new HttpError(404, 'Assessment not found.');
    if (a.status !== 'started') throw new HttpError(409, 'This assessment has already been submitted.');

    // FR-06 — the same checks the browser ran, repeated on the server
    const active = await symptoms.listActive();
    const v = V.validateAssessment(answers, { activeCodes: new Set(active.map((s) => s.code)) });
    if (!v.valid) throw new HttpError(422, 'Some answers need attention.', { errors: v.errors });

    // FR-15 — store answers and symptom links
    const ids = await symptoms.idsByCode(v.rows.map((r) => r.code));
    const missing = v.rows.filter((r) => !ids.has(r.code));
    if (missing.length) throw new Error(`Catalogue is missing codes: ${missing.map((m) => m.code).join(', ')}`);
    await assessments.saveSubmission(a.assessment_id, user.account_id, {
      submitted_at: new Date().toISOString(),
      main_complaint: V.mainComplaintText(v.clean),
      complaint_category: v.clean.category,
      pain_level: v.clean.pain_level,
    }, v.rows.map((r) => ({ symptom_id: ids.get(r.code), severity: r.severity, duration: r.duration })));

    // FR-07 — safety layer runs before any prediction
    const safety = S.check(v.rows, v.clean);
    if (safety.triggered) {
      await assessments.setStatus(a.assessment_id, 'urgent');
      return { status: 'urgent', assessment_id: a.assessment_id };
    }

    // FR-08 — prediction, with controlled failure (NFR-07)
    const model = await models.findActive();
    const fail = async (message) => {
      await assessments.setStatus(a.assessment_id, 'failed');
      throw new HttpError(503, message, { assessment_id: a.assessment_id });
    };
    if (!model) return fail('No prediction model is active right now, so no result was produced. Your answers were saved. Please try again later.');
    if (!model.model_key) return fail(`The active model (${model.model_name}) is registered but not deployed on the prediction service. No result was produced.`);

    let p;
    try {
      p = await predictor.predict(model.model_key, V.toModelFeatures(v.clean, v.rows));
    } catch (e) {
      if (!(e instanceof PredictionUnavailable)) throw e;
      console.warn(`[prediction] ${e.message}`);
      return fail('The prediction service is unavailable, so no result was produced. Your answers were saved. Please try again later.');
    }
    if (!CAT.conditions[p.predicted_condition] || CAT.conditions[p.predicted_condition].category !== v.clean.category) {
      return fail('The prediction service returned a result Tudie cannot use, so no result was produced.');
    }

    const g = V.resultGuidance(p.predicted_condition, v.clean);
    await assessments.insertResult({
      assessment_id: a.assessment_id,
      model_id: model.model_id, // NFR-11: result references the model version used
      predicted_condition: p.predicted_condition,
      model_score: p.model_score,
      urgency_level: g.urgency_level,
      advice: g.advice,
      details: { alternatives: p.alternatives || [], uncertainty: p.uncertainty || null, score_note: p.score_note, inference_ms: p.inference_ms, round_trip_ms: p.elapsed_ms },
    });
    await assessments.setStatus(a.assessment_id, 'completed');
    return { status: 'completed', assessment_id: a.assessment_id };
  }

  const label = (key) => (CAT.conditions[key] || {}).label || key;
  const safetyFor = (a, rows) => (a.status === 'urgent' ? S.check(rows, { category: a.complaint_category, pain_level: a.pain_level }) : null);

  function resultView(r) {
    if (!r) return null;
    return { ...r, model_score: Number(r.model_score), predicted_label: label(r.predicted_condition), advice: (r.advice || '').split('\n').filter(Boolean) };
  }

  async function list(user) {
    const rows = await assessments.listOwned(user.account_id);
    return rows.map(({ rows: symptomRows, result, ...a }) => {
      const safety = safetyFor(a, symptomRows);
      return { ...a, safety_level: safety ? safety.level : null,
        result: result ? { predicted_condition: result.predicted_condition, predicted_label: label(result.predicted_condition), model_score: Number(result.model_score), urgency_level: result.urgency_level } : null };
    });
  }

  async function get(user, id) {
    const full = await assessments.getOwnedFull(id, user.account_id);
    if (!full) throw new HttpError(404, 'Assessment not found.'); // also for other patients' ids
    return { assessment: full.assessment, symptoms: full.rows, safety: safetyFor(full.assessment, full.rows), result: resultView(full.result) };
  }

  return { start, submit, list, get };
}

// The real model, built on first use from the real database and prediction service
let real;
function instance() {
  if (!real) {
    real = createAssessmentModel({
      assessments: require('./assessment.data'),
      symptoms: require('./symptom.model'),
      models: require('./mlModel.model'),
      predictor: require('./prediction.model'),
    });
  }
  return real;
}

module.exports = {
  createAssessmentModel,
  start: (user) => instance().start(user),
  submit: (user, id, answers) => instance().submit(user, id, answers),
  list: (user) => instance().list(user),
  get: (user, id) => instance().get(user, id),
};
