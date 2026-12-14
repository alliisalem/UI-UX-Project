/**
 * ML MODEL METADATA MODEL: which prediction models exist, which one is
 * active, and their recorded evaluation metrics (FR-13, FR-14).
 * The metrics are stored exactly as train.py recorded them; nothing here calculates them.
 */
const { db, must } = require('./db');
const { HttpError, invalid } = require('../errors');

const FIELDS = 'model_id, model_key, created_by_admin_id, model_name, model_type, version, is_active, metrics, trained_at, notes, created_at';

// ---------------- rules ----------------

function modelErrors(body) {
  const errors = [];
  if (typeof body.model_name !== 'string' || !body.model_name.trim()) errors.push({ field: 'model_name', message: 'Enter a model name.' });
  if (typeof body.model_type !== 'string' || !body.model_type.trim()) errors.push({ field: 'model_type', message: 'Enter the model type.' });
  if (!/^\d+\.\d+\.\d+$/.test(body.version || '')) errors.push({ field: 'version', message: 'Use a version like 1.0.0.' });
  if (body.metrics != null && (typeof body.metrics !== 'object' || Array.isArray(body.metrics))) errors.push({ field: 'metrics', message: 'Metrics must be a JSON object.' });
  if (body.model_key != null && body.model_key !== '' && !/^[a-z0-9_]{2,40}$/.test(body.model_key)) errors.push({ field: 'model_key', message: 'Use lowercase letters, numbers and underscores.' });
  return errors;
}
const toId = (v) => { const n = Number(v); if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Model not found.'); return n; };

// ---------------- data ----------------

async function list() {
  return must(await db.from('model').select(FIELDS).order('model_id'));
}
async function findById(id) {
  return must(await db.from('model').select(FIELDS).eq('model_id', id).maybeSingle());
}
async function findActive() {
  return must(await db.from('model').select(FIELDS).eq('is_active', true).maybeSingle());
}
async function nameVersionTaken(name, version, exceptId) {
  let q = db.from('model').select('model_id').eq('model_name', name).eq('version', version);
  if (exceptId) q = q.neq('model_id', exceptId);
  return must(await q).length > 0;
}

// ---------------- actions (FR-13) ----------------

async function register(body, adminId) {
  const b = body || {};
  const errors = modelErrors(b);
  if (!errors.length && (await nameVersionTaken(b.model_name.trim(), b.version))) errors.push({ field: 'version', message: 'This model name and version already exist.' });
  if (errors.length) throw invalid(errors);
  return must(await db.from('model').insert({
    model_key: b.model_key || null, created_by_admin_id: adminId, model_name: b.model_name.trim(), model_type: b.model_type.trim(),
    version: b.version, is_active: false, metrics: b.metrics || null, trained_at: b.trained_at || null, notes: (b.notes || '').trim(),
  }).select(FIELDS).single());
}

async function edit(idParam, body) {
  const id = toId(idParam);
  const b = body || {};
  if (!(await findById(id))) throw new HttpError(404, 'Model not found.');
  const errors = modelErrors(b);
  if (!errors.length && (await nameVersionTaken(b.model_name.trim(), b.version, id))) errors.push({ field: 'version', message: 'This model name and version already exist.' });
  if (errors.length) throw invalid(errors);
  const patch = { model_name: b.model_name.trim(), model_type: b.model_type.trim(), version: b.version, notes: (b.notes || '').trim() };
  if (b.metrics !== undefined) patch.metrics = b.metrics;
  return must(await db.from('model').update(patch).eq('model_id', id).select(FIELDS).maybeSingle());
}

/** Makes one model active (only one can be — enforced by the set_active_model database function), or deactivates it. */
async function setActive(idParam, isActive) {
  const id = toId(idParam);
  if (!(await findById(id))) throw new HttpError(404, 'Model not found.');
  if (isActive === false) must(await db.from('model').update({ is_active: false }).eq('model_id', id));
  else must(await db.rpc('set_active_model', { p_model_id: id }));
  return findById(id);
}

module.exports = { modelErrors, list, findById, findActive, register, edit, setActive };
