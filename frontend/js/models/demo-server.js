/*
 * Tudie DEMO SERVER — runs entirely in the browser (localStorage).
 *
 * It implements the same REST routes, the same validation, the same safety
 * rules and the same authorisation checks as backend/ (Express), so the
 * views and controllers are identical in both modes. It exists so the prototype can be
 * demonstrated without Supabase or the Python service.
 *
 * Differences from the real system (documented in README):
 *   - data lives in this browser only; passwords are hashed with SHA-256 to
 *     imitate Supabase Auth (the real system never stores passwords itself)
 *   - only the Logistic Regression model can run here (its weights are exported
 *     by ml-service/train.py); other models need the Python service
 */
(function () {
  'use strict';
  const CAT = window.TudieCatalogue;
  const V = window.TudieValidation;
  const S = window.TudieSafety;
  const RT = window.TudieModelRuntime;
  const REG = window.TudieModelRegistry;
  const KEY = 'tudie-demo-db-v1';
  const BROWSER_MODEL = 'logistic_regression';

  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));
  const now = () => new Date().toISOString();
  const daysAgo = (d, h = 10) => { const t = new Date(); t.setDate(t.getDate() - d); t.setHours(h, 12, 0, 0); return t.toISOString(); };

  async function hash(pw) {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tudie-demo:' + pw));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 5381; for (const c of 'tudie-demo:' + pw) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'weak-' + (h >>> 0).toString(16);
  }

  // ---------------------------------------------------------------- storage
  let db = null;
  function load() {
    if (db) return db;
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    return db;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage full or blocked */ } }

  async function seed() {
    db = { accounts: [], admins: [], patients: [], symptoms: [], models: [], assessments: [], assessment_symptoms: [], results: [], sessions: {} };
    const adminId = uid();
    db.accounts.push({ account_id: adminId, email: 'admin@tudie.demo', password_hash: await hash('Admin123!'), full_name: 'Salma Nour', created_at: daysAgo(60), is_active: true });
    db.admins.push({ account_id: adminId, admin_level: 1 });
    const people = [
      { email: 'hussain@tudie.demo', name: 'Hussain Eliraqi', dob: '1997-04-12', gender: 'male' },
      { email: 'ava@tudie.demo', name: 'Ava Rahman', dob: '2003-09-03', gender: 'female' },
    ];
    for (const p of people) {
      const id = uid();
      db.accounts.push({ account_id: id, email: p.email, password_hash: await hash('Demo123!'), full_name: p.name, created_at: daysAgo(45), is_active: true });
      db.patients.push({ account_id: id, date_of_birth: p.dob, gender: p.gender });
    }
    CAT.symptoms.forEach((s, i) => db.symptoms.push({ symptom_id: i + 1, code: s.code, symptom_name: s.name, description: s.description, category: s.category, is_active: true }));
    REG.forEach((m, i) => db.models.push({
      model_id: i + 1, model_key: m.key, created_by_admin_id: adminId, model_name: m.model_name, model_type: m.model_type,
      version: m.version, is_active: m.key === BROWSER_MODEL, metrics: m.metrics, trained_at: m.trained_at,
      notes: m.key === BROWSER_MODEL ? 'Active in the browser demo (the only model that can run without the Python service).' : (m.is_active ? 'Best macro F1 in training — active on the Python service.' : ''),
    }));

    // example history for Hussain (persona 1): real model outputs, generated now
    const hussain = db.accounts.find((a) => a.email === 'hussain@tudie.demo').account_id;
    const examples = [
      { d: 38, a: { category: 'injury', body_area: 'knee', description: 'Twisted my knee during five-a-side', symptoms: [{ code: 'swelling', severity: 'moderate' }, { code: 'pain_on_movement', severity: 'severe' }, { code: 'joint_instability', severity: 'moderate' }], followups: { inj_mech: 'twist', inj_pop: 'yes', inj_weight: 'partly', inj_bone: 'no' }, warnings: { wf_breathing: false, wf_chest_pain: false, wf_confusion: false, wf_deformity: false, wf_numb_cold_limb: false }, duration: 'lt_1d', pain_level: 7 } },
      { d: 24, a: { category: 'injury', body_area: 'leg', description: 'Tight hamstring after sprints', symptoms: [{ code: 'muscle_tightness', severity: 'moderate' }, { code: 'pain_on_movement', severity: 'moderate' }], followups: { inj_mech: 'overstretch', inj_pop: 'no', inj_weight: 'normal', inj_bone: 'no' }, warnings: { wf_breathing: false, wf_chest_pain: false, wf_confusion: false, wf_deformity: false }, duration: '1_3d', pain_level: 5 } },
      { d: 12, a: { category: 'headache', description: 'Headache after long day at the screen', symptoms: [{ code: 'band_pressure', severity: 'mild' }, { code: 'neck_tension', severity: 'moderate' }], followups: { ha_onset: 'gradual', ha_activity: 'no', ha_bending: 'no' }, warnings: { wf_breathing: false, wf_chest_pain: false, wf_confusion: false, wf_one_side_weakness: false, wf_fever_stiff_neck: false, wf_head_injury: false }, duration: 'lt_1d', pain_level: 3 } },
      { d: 4, a: { category: 'injury', body_area: 'ankle_foot', description: 'Landed badly on my ankle', symptoms: [{ code: 'swelling', severity: 'moderate' }, { code: 'bruising', severity: 'mild' }, { code: 'pain_on_movement', severity: 'moderate' }], followups: { inj_mech: 'twist', inj_pop: 'no', inj_weight: 'partly', inj_bone: 'no' }, warnings: { wf_breathing: false, wf_chest_pain: false, wf_confusion: false, wf_deformity: false, wf_numb_cold_limb: false }, duration: '1_3d', pain_level: 5 } },
    ];
    examples.forEach((ex) => {
      const id = uid();
      db.assessments.push({ assessment_id: id, patient_account_id: hussain, created_at: daysAgo(ex.d, 9), submitted_at: null, main_complaint: null, complaint_category: null, pain_level: null, status: 'started' });
      runSubmit(db.assessments.at(-1), ex.a, daysAgo(ex.d, 9));
    });
    save();
  }

  // ---------------------------------------------------------------- helpers
  class HttpError extends Error { constructor(status, message, extra) { super(message); this.status = status; this.extra = extra || {}; } }
  function newSession(acc) {
    const token = uid(); const refresh = uid();
    db.sessions[token] = acc.account_id;
    db.refresh = db.refresh || {}; db.refresh[refresh] = acc.account_id;
    return { token, refresh_token: refresh, expires_at: Math.floor(Date.now() / 1000) + 3600, user: publicUser(acc) };
  }
  const role = (id) => (db.admins.some((a) => a.account_id === id) ? 'admin' : 'patient');
  function publicUser(acc) { return { account_id: acc.account_id, email: acc.email, full_name: acc.full_name, role: role(acc.account_id) }; }

  function authenticate(token, needRole) {
    const id = token && db.sessions[token];
    const acc = id && db.accounts.find((a) => a.account_id === id);
    if (!acc) throw new HttpError(401, 'Your session has ended. Please log in again.');
    if (!acc.is_active) { delete db.sessions[token]; save(); throw new HttpError(403, 'This account has been deactivated. Contact the administrator.'); }
    const r = role(acc.account_id);
    if (needRole && r !== needRole) throw new HttpError(403, 'You do not have permission to do that.');
    return { ...acc, role: r };
  }

  const symptomById = (id) => db.symptoms.find((s) => s.symptom_id === id);
  function rowsFor(assessmentId) {
    return db.assessment_symptoms.filter((r) => r.assessment_id === assessmentId).map((r) => {
      const s = symptomById(r.symptom_id);
      return { code: s.code, symptom_name: s.symptom_name, category: s.category, severity: r.severity, duration: r.duration };
    });
  }
  function resultView(r) {
    if (!r) return null;
    const m = db.models.find((x) => x.model_id === r.model_id) || {};
    return { ...r, predicted_label: (CAT.conditions[r.predicted_condition] || {}).label || r.predicted_condition, advice: r.advice.split('\n'),
      model: { model_id: m.model_id, model_name: m.model_name, model_type: m.model_type, version: m.version } };
  }
  function safetyFor(a) {
    if (a.status !== 'urgent') return null;
    return S.check(rowsFor(a.assessment_id), { category: a.complaint_category, pain_level: a.pain_level });
  }
  function assessmentSummary(a) {
    const res = db.results.find((r) => r.assessment_id === a.assessment_id);
    const safety = safetyFor(a);
    return { ...a, result: res ? { predicted_condition: res.predicted_condition, predicted_label: CAT.conditions[res.predicted_condition].label, model_score: res.model_score, urgency_level: res.urgency_level } : null,
      safety_level: safety ? safety.level : null };
  }

  /** The submission pipeline — mirrors backend/src/services/assessment.service.js */
  function runSubmit(a, answers, at) {
    const activeCodes = new Set(db.symptoms.filter((s) => s.is_active).map((s) => s.code));
    const v = V.validateAssessment(answers, { activeCodes });
    if (!v.valid) throw new HttpError(422, 'Some answers need attention.', { errors: v.errors });

    // Save assessment + symptom links (FR-15)
    Object.assign(a, { submitted_at: at || now(), main_complaint: V.mainComplaintText(v.clean), complaint_category: v.clean.category, pain_level: v.clean.pain_level, status: 'submitted' });
    db.assessment_symptoms = db.assessment_symptoms.filter((r) => r.assessment_id !== a.assessment_id);
    v.rows.forEach((r) => {
      const s = db.symptoms.find((x) => x.code === r.code);
      db.assessment_symptoms.push({ assessment_id: a.assessment_id, symptom_id: s.symptom_id, severity: r.severity, duration: r.duration });
    });

    // Safety layer BEFORE any prediction (FR-07)
    const safety = S.check(v.rows, v.clean);
    if (safety.triggered) { a.status = 'urgent'; return { status: 'urgent', assessment_id: a.assessment_id }; }

    // Prediction (FR-08) — controlled failure, never an invented result (NFR-07)
    const model = db.models.find((m) => m.is_active);
    if (!model) { a.status = 'failed'; throw new HttpError(503, 'No prediction model is active right now, so no result was produced. Your answers were saved. Please try again later.', { assessment_id: a.assessment_id }); }
    if (model.model_key !== BROWSER_MODEL) { a.status = 'failed'; throw new HttpError(503, `The active model (${model.model_name}) runs on the Python prediction service, which is not available in the browser demo. No result was produced.`, { assessment_id: a.assessment_id }); }
    let p;
    try { p = RT.predict(V.toModelFeatures(v.clean, v.rows)); } catch (e) { a.status = 'failed'; throw new HttpError(503, 'The prediction service could not process this assessment. No result was produced.', { assessment_id: a.assessment_id }); }

    const g = V.resultGuidance(p.predicted_condition, v.clean);
    db.results.push({ result_id: uid(), assessment_id: a.assessment_id, model_id: model.model_id, predicted_condition: p.predicted_condition,
      model_score: p.model_score, urgency_level: g.urgency_level, advice: g.advice, created_at: at || now(),
      details: { alternatives: p.alternatives, uncertainty: p.uncertainty, score_note: p.score_note, inference_ms: p.inference_ms } });
    a.status = 'completed';
    return { status: 'completed', assessment_id: a.assessment_id };
  }

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const GENDERS = ['female', 'male', 'other', 'prefer_not'];
  function profileErrors(body, isRegister) {
    const errors = [];
    const name = (body.full_name || '').trim();
    if (name.length < 2) errors.push({ field: 'full_name', message: 'Enter your full name.' });
    if (name.length > 100) errors.push({ field: 'full_name', message: 'Name must be 100 characters or fewer.' });
    if (body.date_of_birth) {
      const d = new Date(body.date_of_birth);
      const age = (Date.now() - d) / 31557600000;
      if (isNaN(d)) errors.push({ field: 'date_of_birth', message: 'Enter a valid date.' });
      else if (age < 16) errors.push({ field: 'date_of_birth', message: 'You must be 16 or older to use Tudie.' });
      else if (age > 120) errors.push({ field: 'date_of_birth', message: 'Please check the year.' });
    } else if (isRegister) errors.push({ field: 'date_of_birth', message: 'Enter your date of birth.' });
    if (body.gender && !GENDERS.includes(body.gender)) errors.push({ field: 'gender', message: 'Choose an option from the list.' });
    return errors;
  }

  // ---------------------------------------------------------------- routes
  const routes = [];
  const on = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

  on('GET', '/health', () => ({ status: 'ok', mode: 'demo' }));

  on('POST', '/auth/register', async ({ body }) => {
    const errors = profileErrors(body, true);
    const email = (body.email || '').trim().toLowerCase();
    if (!EMAIL.test(email)) errors.push({ field: 'email', message: 'Enter a valid email address, like name@example.com.' });
    else if (db.accounts.some((a) => a.email === email)) errors.push({ field: 'email', message: 'An account with this email already exists. Try logging in.' });
    const pw = body.password || '';
    if (pw.length < 8 || !/[0-9]/.test(pw) || !/[A-Za-z]/.test(pw)) errors.push({ field: 'password', message: 'Use at least 8 characters, including a letter and a number.' });
    if (errors.length) throw new HttpError(422, 'Please fix the highlighted fields.', { errors });
    const id = uid();
    db.accounts.push({ account_id: id, email, password_hash: await hash(pw), full_name: body.full_name.trim(), created_at: now(), is_active: true });
    db.patients.push({ account_id: id, date_of_birth: body.date_of_birth, gender: body.gender || null });
    return newSession(db.accounts.at(-1));
  });

  on('POST', '/auth/login', async ({ body }) => {
    const email = (body.email || '').trim().toLowerCase();
    const acc = db.accounts.find((a) => a.email === email);
    if (!acc || acc.password_hash !== (await hash(body.password || ''))) throw new HttpError(401, 'Email or password is incorrect.');
    if (!acc.is_active) throw new HttpError(403, 'This account has been deactivated. Contact the administrator.');
    return newSession(acc);
  });

  on('POST', '/auth/logout', ({ token }) => {
    const id = db.sessions[token]; delete db.sessions[token];
    Object.keys(db.refresh || {}).forEach((r) => { if (db.refresh[r] === id) delete db.refresh[r]; });
    return { ok: true };
  });
  on('POST', '/auth/refresh', ({ body }) => {
    db.refresh = db.refresh || {};
    const id = db.refresh[body.refresh_token];
    const acc = id && db.accounts.find((a) => a.account_id === id);
    if (!acc) throw new HttpError(401, 'Your session has ended. Please log in again.');
    if (!acc.is_active) throw new HttpError(403, 'This account has been deactivated. Contact the administrator.');
    delete db.refresh[body.refresh_token]; // refresh tokens are single-use, like Supabase
    return newSession(acc);
  });
  on('POST', '/auth/forgot', ({ body }) => {
    if (!EMAIL.test((body.email || '').trim())) throw new HttpError(422, 'Please fix the highlighted fields.', { errors: [{ field: 'email', message: 'Enter a valid email address, like name@example.com.' }] });
    return { ok: true, message: 'Demo mode does not send emails. With Supabase connected, a reset link would now be on its way if this email has an account.' };
  });
  on('POST', '/auth/reset', () => { throw new HttpError(401, 'Reset links only work when Tudie is connected to Supabase.'); });
  on('PUT', '/auth/password', async ({ token, body }) => {
    const u = authenticate(token);
    const acc = db.accounts.find((a) => a.account_id === u.account_id);
    const errors = [];
    if (!body.current_password) errors.push({ field: 'current_password', message: 'Enter your current password.' });
    else if (acc.password_hash !== (await hash(body.current_password))) errors.push({ field: 'current_password', message: 'Your current password is incorrect.' });
    const np = body.new_password || '';
    if (np.length < 8 || !/[0-9]/.test(np) || !/[A-Za-z]/.test(np)) errors.push({ field: 'new_password', message: 'Use at least 8 characters, including a letter and a number.' });
    else if (np === body.current_password) errors.push({ field: 'new_password', message: 'Choose a password different from your current one.' });
    if (errors.length) throw new HttpError(422, 'Please fix the highlighted fields.', { errors });
    acc.password_hash = await hash(np);
    return { ok: true };
  });
  on('GET', '/me', ({ token }) => publicUser(authenticate(token)));

  on('GET', '/profile', ({ token }) => {
    const u = authenticate(token, 'patient');
    const p = db.patients.find((x) => x.account_id === u.account_id);
    return { account_id: u.account_id, email: u.email, full_name: u.full_name, created_at: u.created_at, date_of_birth: p.date_of_birth, gender: p.gender };
  });
  on('PUT', '/profile', ({ token, body }) => {
    const u = authenticate(token, 'patient');
    const errors = profileErrors(body, false);
    if (errors.length) throw new HttpError(422, 'Please fix the highlighted fields.', { errors });
    const acc = db.accounts.find((a) => a.account_id === u.account_id);
    const p = db.patients.find((x) => x.account_id === u.account_id);
    acc.full_name = body.full_name.trim();
    p.date_of_birth = body.date_of_birth || p.date_of_birth;
    p.gender = body.gender || null;
    return { ok: true };
  });

  on('GET', '/symptoms', ({ token }) => { authenticate(token); return db.symptoms.filter((s) => s.is_active); });

  on('POST', '/assessments', ({ token }) => {
    const u = authenticate(token, 'patient');
    const a = { assessment_id: uid(), patient_account_id: u.account_id, created_at: now(), submitted_at: null, main_complaint: null, complaint_category: null, pain_level: null, status: 'started' };
    db.assessments.push(a);
    return { assessment_id: a.assessment_id, status: a.status };
  });

  const ownAssessment = (u, id) => {
    const a = db.assessments.find((x) => x.assessment_id === id);
    if (!a || a.patient_account_id !== u.account_id) throw new HttpError(404, 'Assessment not found.'); // never reveal others' records
    return a;
  };

  on('POST', '/assessments/:id/submit', ({ token, body, params }) => {
    const u = authenticate(token, 'patient');
    const a = ownAssessment(u, params.id);
    if (a.status !== 'started') throw new HttpError(409, 'This assessment has already been submitted.');
    try { return runSubmit(a, body); } finally { save(); }
  });

  on('GET', '/assessments', ({ token }) => {
    const u = authenticate(token, 'patient');
    return db.assessments.filter((a) => a.patient_account_id === u.account_id && a.status !== 'started')
      .sort((x, y) => (y.submitted_at || '').localeCompare(x.submitted_at || '')).map(assessmentSummary);
  });

  on('GET', '/assessments/:id', ({ token, params }) => {
    const u = authenticate(token, 'patient');
    const a = ownAssessment(u, params.id);
    return { assessment: a, symptoms: rowsFor(a.assessment_id), safety: safetyFor(a), result: resultView(db.results.find((r) => r.assessment_id === a.assessment_id)) };
  });

  // ---- admin
  on('GET', '/admin/overview', ({ token }) => {
    authenticate(token, 'admin');
    return { accounts: db.accounts.length, active_accounts: db.accounts.filter((a) => a.is_active).length, patients: db.patients.length,
      assessments: db.assessments.filter((a) => a.status !== 'started').length, active_symptoms: db.symptoms.filter((s) => s.is_active).length,
      active_model: (db.models.find((m) => m.is_active) || {}).model_name || null };
  });

  on('GET', '/admin/accounts', ({ token }) => {
    authenticate(token, 'admin');
    // account information only — no assessments or health details (SRS 2.3)
    return db.accounts.map((a) => ({ account_id: a.account_id, email: a.email, full_name: a.full_name, created_at: a.created_at, is_active: a.is_active, role: role(a.account_id) }));
  });
  on('PATCH', '/admin/accounts/:id', ({ token, params, body }) => {
    const me = authenticate(token, 'admin');
    const acc = db.accounts.find((a) => a.account_id === params.id);
    if (!acc) throw new HttpError(404, 'Account not found.');
    if ('is_active' in body) {
      if (typeof body.is_active !== 'boolean') throw new HttpError(422, 'is_active must be true or false.');
      if (acc.account_id === me.account_id && !body.is_active) throw new HttpError(409, 'You cannot deactivate your own account.');
      acc.is_active = body.is_active;
      if (!acc.is_active) Object.keys(db.sessions).forEach((t) => { if (db.sessions[t] === acc.account_id) delete db.sessions[t]; });
    }
    if ('full_name' in body) {
      const n = (body.full_name || '').trim();
      if (n.length < 2 || n.length > 100) throw new HttpError(422, 'Please fix the highlighted fields.', { errors: [{ field: 'full_name', message: 'Name must be 2–100 characters.' }] });
      acc.full_name = n;
    }
    return { ok: true };
  });

  function symptomErrors(body, id) {
    const errors = [];
    const name = (body.symptom_name || '').trim();
    if (name.length < 2 || name.length > 80) errors.push({ field: 'symptom_name', message: 'Name must be 2–80 characters.' });
    else if (db.symptoms.some((s) => s.symptom_name.toLowerCase() === name.toLowerCase() && s.symptom_id !== id)) errors.push({ field: 'symptom_name', message: 'A symptom with this name already exists.' });
    if (!CAT.categories[body.category] && body.category !== 'warning') errors.push({ field: 'category', message: 'Choose a category.' });
    if ((body.description || '').length > 300) errors.push({ field: 'description', message: 'Keep the description under 300 characters.' });
    return errors;
  }
  on('GET', '/admin/symptoms', ({ token }) => { authenticate(token, 'admin'); return db.symptoms; });
  on('POST', '/admin/symptoms', ({ token, body }) => {
    authenticate(token, 'admin');
    const errors = symptomErrors(body);
    if (errors.length) throw new HttpError(422, 'Please fix the highlighted fields.', { errors });
    let code = body.symptom_name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
    while (db.symptoms.some((s) => s.code === code)) code += '_x';
    const s = { symptom_id: Math.max(0, ...db.symptoms.map((x) => x.symptom_id)) + 1, code, symptom_name: body.symptom_name.trim(), description: (body.description || '').trim(), category: body.category, is_active: true };
    db.symptoms.push(s);
    return s;
  });
  on('PUT', '/admin/symptoms/:id', ({ token, params, body }) => {
    authenticate(token, 'admin');
    const s = db.symptoms.find((x) => x.symptom_id === Number(params.id));
    if (!s) throw new HttpError(404, 'Symptom not found.');
    const errors = symptomErrors(body, s.symptom_id);
    if (errors.length) throw new HttpError(422, 'Please fix the highlighted fields.', { errors });
    Object.assign(s, { symptom_name: body.symptom_name.trim(), description: (body.description || '').trim(), category: body.category });
    return s;
  });
  on('PATCH', '/admin/symptoms/:id/status', ({ token, params, body }) => {
    authenticate(token, 'admin');
    const s = db.symptoms.find((x) => x.symptom_id === Number(params.id));
    if (!s) throw new HttpError(404, 'Symptom not found.');
    if (typeof body.is_active !== 'boolean') throw new HttpError(422, 'is_active must be true or false.');
    s.is_active = body.is_active;
    return s;
  });

  function modelErrors(body, id) {
    const errors = [];
    if (!(body.model_name || '').trim()) errors.push({ field: 'model_name', message: 'Enter a model name.' });
    if (!(body.model_type || '').trim()) errors.push({ field: 'model_type', message: 'Enter the model type.' });
    if (!/^\d+\.\d+\.\d+$/.test(body.version || '')) errors.push({ field: 'version', message: 'Use a version like 1.0.0.' });
    else if (db.models.some((m) => m.model_name === (body.model_name || '').trim() && m.version === body.version && m.model_id !== id)) errors.push({ field: 'version', message: 'This model name and version already exist.' });
    if (body.metrics != null && (typeof body.metrics !== 'object' || Array.isArray(body.metrics))) errors.push({ field: 'metrics', message: 'Metrics must be a JSON object.' });
    return errors;
  }
  on('GET', '/admin/models', ({ token }) => { authenticate(token, 'admin'); return db.models; });
  on('POST', '/admin/models', ({ token, body }) => {
    const me = authenticate(token, 'admin');
    const errors = modelErrors(body);
    if (errors.length) throw new HttpError(422, 'Please fix the highlighted fields.', { errors });
    const m = { model_id: Math.max(0, ...db.models.map((x) => x.model_id)) + 1, model_key: (body.model_key || '').trim() || null, created_by_admin_id: me.account_id,
      model_name: body.model_name.trim(), model_type: body.model_type.trim(), version: body.version, is_active: false, metrics: body.metrics || null, trained_at: body.trained_at || null, notes: (body.notes || '').trim() };
    db.models.push(m);
    return m;
  });
  on('PUT', '/admin/models/:id', ({ token, params, body }) => {
    authenticate(token, 'admin');
    const m = db.models.find((x) => x.model_id === Number(params.id));
    if (!m) throw new HttpError(404, 'Model not found.');
    const errors = modelErrors(body, m.model_id);
    if (errors.length) throw new HttpError(422, 'Please fix the highlighted fields.', { errors });
    Object.assign(m, { model_name: body.model_name.trim(), model_type: body.model_type.trim(), version: body.version, notes: (body.notes || '').trim(), metrics: body.metrics === undefined ? m.metrics : body.metrics });
    return m;
  });
  on('POST', '/admin/models/:id/activate', ({ token, params, body }) => {
    authenticate(token, 'admin');
    const m = db.models.find((x) => x.model_id === Number(params.id));
    if (!m) throw new HttpError(404, 'Model not found.');
    const active = body.is_active !== false;
    if (active) db.models.forEach((x) => { x.is_active = false; });
    m.is_active = active;
    return m;
  });

  on('POST', '/demo/reset', async () => { await seed(); return { ok: true }; });

  // ---------------------------------------------------------------- entry point
  async function handle(method, path, body, token) {
    if (!load()) await seed();
    await new Promise((r) => setTimeout(r, 180)); // feel like a network round-trip
    const route = routes.find((r) => r.method === method && r.re.test(path));
    if (!route) return { status: 404, data: { message: 'Not found' } };
    try {
      const data = await route.fn({ body: body || {}, token, params: path.match(route.re).groups || {} });
      save();
      return { status: 200, data };
    } catch (e) {
      save();
      if (e instanceof HttpError) return { status: e.status, data: { message: e.message, ...e.extra } };
      console.error(e);
      return { status: 500, data: { message: 'Something went wrong in the demo server.' } };
    }
  }

  window.TudieDemoServer = { handle };
})();
