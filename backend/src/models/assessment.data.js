/**
 * ASSESSMENT DATA: database queries for the assessment, assessment_symptom
 * and result tables. Used only by assessment.model.js.
 * Every query that reads patient data is filtered by patient_account_id (NFR-03).
 */
const { db, must } = require('./db');

const A_FIELDS = 'assessment_id, patient_account_id, created_at, submitted_at, main_complaint, complaint_category, pain_level, status';
const ROWS = 'assessment_symptom(severity, duration, symptom(code, symptom_name, category))';
const RESULT = 'result(result_id, model_id, predicted_condition, model_score, urgency_level, advice, details, created_at, model(model_id, model_name, model_type, version))';

const flatRows = (rows) => (rows || []).map((r) => ({ code: r.symptom.code, symptom_name: r.symptom.symptom_name, category: r.symptom.category, severity: r.severity, duration: r.duration }));
const one = (x) => (Array.isArray(x) ? x[0] || null : x || null);

module.exports = {
  async create(patientId) {
    return must(await db.from('assessment').insert({ patient_account_id: patientId, status: 'started' }).select(A_FIELDS).single());
  },
  async findOwned(id, patientId) {
    return must(await db.from('assessment').select(A_FIELDS).eq('assessment_id', id).eq('patient_account_id', patientId).maybeSingle());
  },
  async saveSubmission(id, patientId, fields, rows) {
    must(await db.from('assessment').update({ ...fields, status: 'submitted' }).eq('assessment_id', id).eq('patient_account_id', patientId));
    must(await db.from('assessment_symptom').delete().eq('assessment_id', id));
    if (rows.length) must(await db.from('assessment_symptom').insert(rows.map((r) => ({ assessment_id: id, ...r }))));
  },
  async setStatus(id, status) {
    must(await db.from('assessment').update({ status }).eq('assessment_id', id));
  },
  async insertResult(row) {
    return must(await db.from('result').insert(row).select('result_id').single());
  },
  async listOwned(patientId) {
    const rows = must(await db.from('assessment').select(`${A_FIELDS}, ${ROWS}, ${RESULT}`)
      .eq('patient_account_id', patientId).neq('status', 'started').order('submitted_at', { ascending: false }));
    return rows.map(({ assessment_symptom, result, ...a }) => ({ ...a, rows: flatRows(assessment_symptom), result: one(result) }));
  },
  async getOwnedFull(id, patientId) {
    const row = must(await db.from('assessment').select(`${A_FIELDS}, ${ROWS}, ${RESULT}`).eq('assessment_id', id).eq('patient_account_id', patientId).maybeSingle());
    if (!row) return null;
    const { assessment_symptom, result, ...a } = row;
    return { assessment: a, rows: flatRows(assessment_symptom), result: one(result) };
  },
  async countSubmitted() {
    const r = await db.from('assessment').select('assessment_id', { count: 'exact', head: true }).neq('status', 'started');
    return r.count || 0;
  },
};
