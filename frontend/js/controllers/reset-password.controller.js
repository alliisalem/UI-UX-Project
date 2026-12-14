/**
 * RESET PASSWORD CONTROLLER
 * Supabase's reset email links here with the session in the URL fragment:
 *   reset-password.html#access_token=…&type=recovery&…
 * The fragment never reaches a server log. We read it, clear it from the
 * address bar, and send it once to POST /api/auth/reset with the new password.
 */
(async function () {
  'use strict';
  const View = window.Views.resetPassword;
  const Api = window.TudieApi;
  const Account = window.TudieAccount;

  await window.App.startPublicPage();
  View.render();

  const hash = new URLSearchParams(location.hash.slice(1));
  const token = hash.get('access_token');
  const linkError = hash.get('error_description');
  if (location.hash) history.replaceState(null, '', location.pathname);
  if (!token) return View.showBadLink(linkError ? linkError.replace(/\+/g, ' ') : 'This page needs the link from your password-reset email.');

  View.onSubmit(async ({ password, confirm }) => {
    const errors = Account.newPasswordErrors(password, confirm);
    if (errors.length) return View.showErrors(errors);
    View.setBusy(true);
    try {
      await Api.resetPassword(token, password);
      Api.endSession();
      location.href = 'login.html?reset=1';
    } catch (err) {
      View.setBusy(false);
      View.showErrors(err.errors, err.errors && err.errors.length ? null : err.message);
    }
  });
})();
