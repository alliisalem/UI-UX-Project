/**
 * ACCOUNT MODEL (browser): quick checks on login, sign-up and password forms
 * so mistakes show instantly. The server checks everything again (FR-01).
 */
(function () {
  'use strict';
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function passwordError(pw) {
    if (typeof pw !== 'string' || pw.length < 8 || !/[0-9]/.test(pw) || !/[A-Za-z]/.test(pw)) return 'Use at least 8 characters, including a letter and a number.';
    return null;
  }
  const emailError = (email) => (EMAIL.test(String(email || '').trim()) ? null : 'Enter a valid email address, like name@example.com.');

  function loginErrors({ email, password }) {
    const errors = [];
    if (!String(email || '').trim()) errors.push({ field: 'email', message: 'Enter your email address.' });
    if (!password) errors.push({ field: 'password', message: 'Enter your password.' });
    return errors;
  }

  function registerErrors(v) {
    const errors = [];
    if (String(v.full_name || '').trim().length < 2) errors.push({ field: 'full_name', message: 'Enter your full name.' });
    const e = emailError(v.email); if (e) errors.push({ field: 'email', message: e });
    const p = passwordError(v.password); if (p) errors.push({ field: 'password', message: p });
    if (!v.date_of_birth) errors.push({ field: 'date_of_birth', message: 'Enter your date of birth.' });
    if (!v.ack) errors.push({ field: 'ack', message: 'Please confirm you understand this before continuing.' });
    return errors;
  }

  /** New password typed twice (reset page and settings). */
  function newPasswordErrors(password, confirm, fields = { password: 'password', confirm: 'confirm' }) {
    const p = passwordError(password);
    if (p) return [{ field: fields.password, message: p }];
    if (password !== confirm) return [{ field: fields.confirm, message: "The two passwords don't match." }];
    return [];
  }

  /** Only allow redirects to our own pages after login. */
  const safeNextPage = (next) => (next && /^[a-z-]+\.html(\?[\w=&%-]*)?$/i.test(next) && next !== 'admin.html' ? next : null);

  window.TudieAccount = { passwordError, emailError, loginErrors, registerErrors, newPasswordErrors, safeNextPage };
})();
