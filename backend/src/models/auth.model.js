/**
 * AUTH MODEL: logins, sessions and passwords (FR-01, FR-02, NFR-04).
 * Supabase Auth stores and checks every password; Tudie never sees a hash.
 * Every function here returns plain data or throws an HttpError.
 */
const supabase = require('../config/supabase');
const env = require('../config/env');
const Account = require('./account.model');
const { HttpError, invalid } = require('../errors');

const SESSION_ENDED = 'Your session has ended. Please log in again.';
const DEACTIVATED = 'This account has been deactivated. Contact the administrator.';

/** The session object the browser stores. */
const toSession = (session, user) => ({
  token: session.access_token,
  refresh_token: session.refresh_token,
  expires_at: session.expires_at, // unix seconds
  user,
});

/** Reads the user id inside an access token, or null if the token is not valid. */
async function userIdFromToken(token) {
  const { data, error } = await supabase.admin.auth.getUser(token || '');
  return error || !data.user ? null : data.user.id;
}

/** Revokes a session (the refresh token stops working). */
async function signOut(token, scope) {
  await supabase.admin.auth.admin.signOut(token, scope).catch(() => {});
}

/** Creates a login in Supabase Auth and returns its id. */
async function createLogin(email, password) {
  // email_confirm: true skips the confirmation email for the prototype (see docs/SUPABASE-SETUP.md)
  const { data, error } = await supabase.admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) throw invalid([{ field: 'email', message: 'An account with this email already exists. Try logging in.' }]);
    if (/password/i.test(error.message)) throw invalid([{ field: 'password', message: error.message }]);
    throw error;
  }
  return data.user.id;
}

// ---------------------------------------------------------------- flows

/** FR-01: validate, create the login, add the account + patient rows, sign in. */
async function registerPatient(body) {
  const email = Account.normaliseEmail(body.email);
  const errors = Account.registerErrors(body);
  if (!errors.some((e) => e.field === 'email') && (await Account.findByEmail(email))) {
    errors.push({ field: 'email', message: 'An account with this email already exists. Try logging in.' });
  }
  if (errors.length) throw invalid(errors);

  const id = await createLogin(email, body.password);
  const full_name = body.full_name.trim();
  try {
    await Account.createPatient({ account_id: id, email, full_name, date_of_birth: body.date_of_birth, gender: body.gender });
  } catch (e) {
    await supabase.admin.auth.admin.deleteUser(id); // undo the login so no half-made account is left
    throw e;
  }
  const { data, error } = await supabase.authClient().auth.signInWithPassword({ email, password: body.password });
  if (error) throw error;
  return toSession(data.session, Account.toPublicUser({ account_id: id, email, full_name }, 'patient'));
}

/** FR-02: check the password with Supabase, refuse deactivated accounts. */
async function logIn(emailInput, password) {
  const email = Account.normaliseEmail(emailInput);
  const errors = [];
  if (!email) errors.push({ field: 'email', message: 'Enter your email address.' });
  if (typeof password !== 'string' || !password) errors.push({ field: 'password', message: 'Enter your password.' });
  if (errors.length) throw invalid(errors);

  const { data, error } = await supabase.authClient().auth.signInWithPassword({ email, password });
  if (error || !data.session) {
    if (error && /banned/i.test(error.message)) throw new HttpError(403, DEACTIVATED);
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  const account = await Account.findById(data.user.id);
  if (!account) throw new HttpError(401, 'Email or password is incorrect.');
  if (!account.is_active) { await signOut(data.session.access_token); throw new HttpError(403, DEACTIVATED); }
  return toSession(data.session, Account.toPublicUser(account, await Account.roleOf(account.account_id)));
}

/** Swaps a refresh token for a new session (access tokens last about an hour). */
async function refreshSession(refreshToken) {
  if (typeof refreshToken !== 'string' || !refreshToken) throw new HttpError(401, SESSION_ENDED);
  const { data, error } = await supabase.authClient().auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session) throw new HttpError(401, SESSION_ENDED);
  const account = await Account.findById(data.user.id);
  if (!account) throw new HttpError(401, SESSION_ENDED);
  if (!account.is_active) throw new HttpError(403, DEACTIVATED);
  return toSession(data.session, Account.toPublicUser(account, await Account.roleOf(account.account_id)));
}

/** Sends a reset email. Same answer whether or not the email has an account, so it can't reveal who is registered. */
async function sendPasswordReset(emailInput) {
  const email = Account.normaliseEmail(emailInput);
  if (!Account.EMAIL.test(email)) throw invalid([{ field: 'email', message: 'Enter a valid email address, like name@example.com.' }]);
  const account = await Account.findByEmail(email);
  if (account && account.is_active) {
    const { error } = await supabase.authClient().auth.resetPasswordForEmail(email, { redirectTo: `${env.appUrl}/reset-password.html` });
    if (error) console.warn(`[auth] reset email failed: ${error.message}`);
  }
  return { ok: true, message: 'If an account exists for that email, we have sent a link to reset the password. Check your inbox and spam folder.' };
}

/** Sets a new password using the token from the reset email, then ends every other session. */
async function resetPassword(token, password) {
  const pwErr = Account.passwordError(password);
  if (pwErr) throw invalid([{ field: 'password', message: pwErr }]);
  const id = await userIdFromToken(typeof token === 'string' ? token : '');
  if (!id) throw new HttpError(401, 'This reset link has expired or was already used. Ask for a new one.');
  const account = await Account.findById(id);
  if (!account || !account.is_active) throw new HttpError(403, 'This account cannot be reset. Contact the administrator.');
  const upd = await supabase.admin.auth.admin.updateUserById(id, { password });
  if (upd.error) throw invalid([{ field: 'password', message: upd.error.message }]);
  await signOut(token, 'global');
  return { ok: true };
}

/** Changes the password of a logged-in user after checking the current one. */
async function changePassword(user, current, next) {
  const errors = [];
  if (!current) errors.push({ field: 'current_password', message: 'Enter your current password.' });
  const pwErr = Account.passwordError(next);
  if (pwErr) errors.push({ field: 'new_password', message: pwErr });
  else if (next === current) errors.push({ field: 'new_password', message: 'Choose a password different from your current one.' });
  if (errors.length) throw invalid(errors);

  const check = await supabase.authClient().auth.signInWithPassword({ email: user.email, password: current });
  if (check.error) throw invalid([{ field: 'current_password', message: 'Your current password is incorrect.' }]);
  await signOut(check.data.session.access_token);

  const upd = await supabase.admin.auth.admin.updateUserById(user.account_id, { password: next });
  if (upd.error) throw invalid([{ field: 'new_password', message: upd.error.message }]);
  return { ok: true };
}

/** Used by middleware/auth.js on every protected request (FR-02, NFR-03). */
async function userFromToken(token) {
  if (!token) throw new HttpError(401, 'Please log in to continue.');
  const id = await userIdFromToken(token);
  if (!id) throw new HttpError(401, SESSION_ENDED);
  const account = await Account.findById(id);
  if (!account) throw new HttpError(401, 'Account not found.');
  if (!account.is_active) throw new HttpError(403, DEACTIVATED);
  return { ...account, role: await Account.roleOf(account.account_id) };
}

module.exports = {
  registerPatient, logIn, refreshSession, signOut, sendPasswordReset, resetPassword, changePassword,
  userFromToken, createLogin,
  deleteLogin: (id) => supabase.admin.auth.admin.deleteUser(id),
};
