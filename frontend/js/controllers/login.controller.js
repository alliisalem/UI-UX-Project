/** LOGIN CONTROLLER (FR-02) */
(async function () {
  'use strict';
  const View = window.Views.login;
  const Api = window.TudieApi;
  const Account = window.TudieAccount;

  await window.App.startPublicPage();
  View.render();

  const params = new URLSearchParams(location.search);
  if (params.get('reason') === 'inactive') View.showNotice('inactive');
  if (params.get('reset') === '1') View.showNotice('reset');
  if ((await Api.mode()) === 'demo') View.showDemoAccounts();

  View.onSubmit(async (values) => {
    const errors = Account.loginErrors(values);
    if (errors.length) return View.showErrors(errors);
    View.setBusy(true);
    try {
      const session = await Api.login({ email: values.email, password: values.password });
      Api.startSession(session);
      location.href = session.user.role === 'admin' ? 'admin.html' : (Account.safeNextPage(params.get('next')) || 'dashboard.html');
    } catch (err) {
      View.setBusy(false);
      View.showErrors(err.errors, err.message);
    }
  });
})();
