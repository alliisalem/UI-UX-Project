/** FORGOT PASSWORD CONTROLLER */
(async function () {
  'use strict';
  const View = window.Views.forgotPassword;
  const Api = window.TudieApi;
  const Account = window.TudieAccount;

  await window.App.startPublicPage();
  View.render();

  View.onSubmit(async ({ email }) => {
    const e = Account.emailError(email);
    if (e) return View.showErrors([{ field: 'email', message: e }]);
    View.setBusy(true);
    try {
      const reply = await Api.forgotPassword(email.trim());
      View.showSent(reply.message);
    } catch (err) {
      View.setBusy(false);
      View.showErrors(err.errors, err.errors && err.errors.length ? null : err.message);
    }
  });
})();
