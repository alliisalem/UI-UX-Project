/** REGISTER CONTROLLER (FR-01) */
(async function () {
  'use strict';
  const View = window.Views.register;
  const Api = window.TudieApi;
  const Account = window.TudieAccount;

  await window.App.startPublicPage();
  View.render();

  View.onSubmit(async (values) => {
    const errors = Account.registerErrors(values); // instant check; the server checks again
    if (errors.length) return View.showErrors(errors);
    View.setBusy(true);
    try {
      Api.startSession(await Api.register({
        full_name: values.full_name, email: values.email, password: values.password,
        date_of_birth: values.date_of_birth, gender: values.gender || null,
      }));
      location.href = 'dashboard.html?welcome=1';
    } catch (err) {
      View.setBusy(false);
      View.showErrors(err.errors, err.errors && err.errors.length ? null : err.message);
    }
  });
})();
