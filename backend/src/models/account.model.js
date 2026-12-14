/**
 * ACCOUNT MODEL: the account, patient and admin tables, plus the rules
 * for names, emails, passwords and profile details.
 */
const { db, must } = require('./db');
const supabase = require('../config/supabase');
const { HttpError, invalid } = require('../errors');

const FIELDS = 'account_id, email, full_name, created_at, is_active';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GENDERS = ['female', 'male', 'other', 'prefer_not'];

// ---------------- rules ----------------

/** Password rule shared by register, reset and change. Returns a message or null. */
function passwordError(pw) {
  if (typeof pw !== 'string' || pw.length < 8 || !/[0-9]/.test(pw) || !/[A-Za-z]/.test(pw)) return 'Use at least 8 characters, including a letter and a number.';
  if (pw.length > 72) return 'Use 72 characters or fewer.';
  return null;
}

function profileErrors(body, { register = false } = {}) {
  const errors = [];
  const name = typeof body.full_name === 'string' ? body.full_name.trim() : '';
  if (name.length < 2) errors.push({ field: 'full_name', message: 'Enter your full name.' });
  if (name.length > 100) errors.push({ field: 'full_name', message: 'Name must be 100 characters or fewer.' });
  if (body.date_of_birth) {
    const d = new Date(body.date_of_birth);
    const age = (Date.now() - d) / 31557600000;
    if (Number.isNaN(d.getTime()) || !/^\d{4}-\d{2}-\d{2}$/.test(body.date_of_birth)) errors.push({ field: 'date_of_birth', message: 'Enter a valid date.' });
    else if (age < 16) errors.push({ field: 'date_of_birth', message: 'You must be 16 or older to use Tudie.' });
    else if (age > 120) errors.push({ field: 'date_of_birth', message: 'Please check the year.' });
  } else if (register) errors.push({ field: 'date_of_birth', message: 'Enter your date of birth.' });
  if (body.gender != null && body.gender !== '' && !GENDERS.includes(body.gender)) errors.push({ field: 'gender', message: 'Choose an option from the list.' });
  return errors;
}

function registerErrors(body) {
  const errors = profileErrors(body, { register: true });
  if (!EMAIL.test(normaliseEmail(body.email))) errors.push({ field: 'email', message: 'Enter a valid email address, like name@example.com.' });
  const pwErr = passwordError(body.password);
  if (pwErr) errors.push({ field: 'password', message: pwErr });
  return errors;
}

const normaliseEmail = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');
const toPublicUser = (a, role) => ({ account_id: a.account_id, email: a.email, full_name: a.full_name, role });

// ---------------- data ----------------

async function findById(id) {
  return must(await db.from('account').select(FIELDS).eq('account_id', id).maybeSingle());
}
async function findByEmail(email) {
  return must(await db.from('account').select(FIELDS).eq('email', email).maybeSingle());
}
async function roleOf(id) {
  const row = must(await db.from('admin').select('account_id').eq('account_id', id).maybeSingle());
  return row ? 'admin' : 'patient';
}
async function createPatient({ account_id, email, full_name, date_of_birth, gender }) {
  must(await db.from('account').insert({ account_id, email, full_name, is_active: true }));
  must(await db.from('patient').insert({ account_id, date_of_birth, gender: gender || null }));
}
async function createAdmin({ account_id, email, full_name }) {
  if (!(await findById(account_id))) must(await db.from('account').insert({ account_id, email, full_name }));
  must(await db.from('admin').upsert({ account_id, admin_level: 1 }));
}
async function getProfile(id) {
  const row = must(await db.from('account').select(`${FIELDS}, patient!inner(date_of_birth, gender)`).eq('account_id', id).single());
  const { patient, ...account } = row;
  return { ...account, date_of_birth: patient.date_of_birth, gender: patient.gender };
}
async function updateProfile(id, { full_name, date_of_birth, gender }) {
  must(await db.from('account').update({ full_name }).eq('account_id', id));
  const patch = { gender: gender || null };
  if (date_of_birth) patch.date_of_birth = date_of_birth;
  must(await db.from('patient').update(patch).eq('account_id', id));
}
/** Admin list: account information only — never assessments or health details (SRS 2.3). */
async function listForAdmin() {
  const rows = must(await db.from('account').select(`${FIELDS}, admin(account_id)`).order('created_at'));
  return rows.map(({ admin, ...a }) => ({ ...a, role: admin ? 'admin' : 'patient' }));
}
async function update(id, fields) {
  return must(await db.from('account').update(fields).eq('account_id', id).select(FIELDS).maybeSingle());
}
async function counts() {
  const total = await db.from('account').select('account_id', { count: 'exact', head: true });
  const active = await db.from('account').select('account_id', { count: 'exact', head: true }).eq('is_active', true);
  const patients = await db.from('patient').select('account_id', { count: 'exact', head: true });
  return { accounts: total.count || 0, active_accounts: active.count || 0, patients: patients.count || 0 };
}

/** FR-11: an administrator renames or (de)activates an account. Deactivating also blocks the login in Supabase Auth. */
async function updateAsAdmin(adminId, targetId, body) {
  const target = await findById(targetId);
  if (!target) throw new HttpError(404, 'Account not found.');
  const patch = {};
  if ('is_active' in body) {
    if (typeof body.is_active !== 'boolean') throw invalid([{ field: 'is_active', message: 'is_active must be true or false.' }]);
    if (target.account_id === adminId && !body.is_active) throw new HttpError(409, 'You cannot deactivate your own account.');
    patch.is_active = body.is_active;
  }
  if ('full_name' in body) {
    const n = typeof body.full_name === 'string' ? body.full_name.trim() : '';
    if (n.length < 2 || n.length > 100) throw invalid([{ field: 'full_name', message: 'Name must be 2–100 characters.' }]);
    patch.full_name = n;
  }
  if (!Object.keys(patch).length) throw invalid([{ field: 'body', message: 'Nothing to update.' }]);
  const updated = await update(target.account_id, patch);
  if ('is_active' in patch) await setLoginBlocked(target.account_id, !patch.is_active);
  return updated;
}

/** FR-03: a patient edits their own profile (not email or role). */
async function saveProfile(accountId, body) {
  const errors = profileErrors(body || {});
  if (errors.length) throw invalid(errors);
  await updateProfile(accountId, { full_name: body.full_name.trim(), date_of_birth: body.date_of_birth || null, gender: body.gender || null });
  return { ok: true };
}

/** Blocks or unblocks the account's login in Supabase Auth. */
async function setLoginBlocked(accountId, blocked) {
  await supabase.admin.auth.admin.updateUserById(accountId, { ban_duration: blocked ? '876000h' : 'none' }).catch(() => {});
}

module.exports = {
  updateAsAdmin, saveProfile, setLoginBlocked,
  EMAIL, passwordError, profileErrors, registerErrors, normaliseEmail, toPublicUser,
  findById, findByEmail, roleOf, createPatient, createAdmin, getProfile, updateProfile, listForAdmin, update, counts,
};
