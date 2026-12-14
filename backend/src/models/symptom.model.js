/**
 * SYMPTOM MODEL: the symptom catalogue (FR-12) and its rules.
 */
const { db, must } = require('./db');
const { catalogue } = require('./rules');
const { HttpError, invalid } = require('../errors');

const FIELDS = 'symptom_id, code, symptom_name, description, category, is_active';
const CATEGORIES = [...Object.keys(catalogue.categories), 'warning'];

// ---------------- rules ----------------

function symptomErrors(body) {
  const errors = [];
  const name = typeof body.symptom_name === 'string' ? body.symptom_name.trim() : '';
  if (name.length < 2 || name.length > 80) errors.push({ field: 'symptom_name', message: 'Name must be 2–80 characters.' });
  if (!CATEGORIES.includes(body.category)) errors.push({ field: 'category', message: 'Choose a category.' });
  if (body.description != null && (typeof body.description !== 'string' || body.description.length > 300)) errors.push({ field: 'description', message: 'Keep the description under 300 characters.' });
  return errors;
}

/** "Night sweats" → "night_sweats" */
const toCode = (name) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
const toId = (v) => { const n = Number(v); if (!Number.isInteger(n) || n < 1) throw new HttpError(404, 'Symptom not found.'); return n; };

// ---------------- data ----------------

async function listActive() {
  return must(await db.from('symptom').select(FIELDS).eq('is_active', true).order('symptom_id'));
}
async function listAll() {
  return must(await db.from('symptom').select(FIELDS).order('symptom_id'));
}
/** code → symptom_id for every catalogue entry (active or not, so past answers stay linked). */
async function idsByCode(codes) {
  const rows = must(await db.from('symptom').select('symptom_id, code').in('code', codes));
  return new Map(rows.map((r) => [r.code, r.symptom_id]));
}
async function findById(id) {
  return must(await db.from('symptom').select(FIELDS).eq('symptom_id', id).maybeSingle());
}
async function nameTaken(name, exceptId) {
  let q = db.from('symptom').select('symptom_id').ilike('symptom_name', name);
  if (exceptId) q = q.neq('symptom_id', exceptId);
  return must(await q).length > 0;
}
async function codeTaken(code) {
  return must(await db.from('symptom').select('symptom_id').eq('code', code)).length > 0;
}
async function countActive() {
  const r = await db.from('symptom').select('symptom_id', { count: 'exact', head: true }).eq('is_active', true);
  return r.count || 0;
}

// ---------------- actions (FR-12) ----------------

async function add(body) {
  const errors = symptomErrors(body || {});
  if (!errors.length && (await nameTaken(body.symptom_name.trim()))) errors.push({ field: 'symptom_name', message: 'A symptom with this name already exists.' });
  if (errors.length) throw invalid(errors);
  let code = toCode(body.symptom_name);
  while (await codeTaken(code)) code += '_x';
  return must(await db.from('symptom').insert({ code, symptom_name: body.symptom_name.trim(), description: (body.description || '').trim(), category: body.category, is_active: true }).select(FIELDS).single());
}

async function edit(idParam, body) {
  const id = toId(idParam);
  if (!(await findById(id))) throw new HttpError(404, 'Symptom not found.');
  const errors = symptomErrors(body || {});
  if (!errors.length && (await nameTaken(body.symptom_name.trim(), id))) errors.push({ field: 'symptom_name', message: 'A symptom with this name already exists.' });
  if (errors.length) throw invalid(errors);
  return must(await db.from('symptom').update({ symptom_name: body.symptom_name.trim(), description: (body.description || '').trim(), category: body.category }).eq('symptom_id', id).select(FIELDS).maybeSingle());
}

async function setActive(idParam, isActive) {
  const id = toId(idParam);
  if (typeof isActive !== 'boolean') throw invalid([{ field: 'is_active', message: 'is_active must be true or false.' }]);
  const s = must(await db.from('symptom').update({ is_active: isActive }).eq('symptom_id', id).select(FIELDS).maybeSingle());
  if (!s) throw new HttpError(404, 'Symptom not found.');
  return s;
}

module.exports = { symptomErrors, toCode, listActive, listAll, idsByCode, findById, countActive, add, edit, setActive };
