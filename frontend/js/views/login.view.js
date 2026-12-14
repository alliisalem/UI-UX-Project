/** LOGIN VIEW */
(function () {
  'use strict';
  const C = window.Views.common;
  const form = () => C.$('#loginForm');

  function showNotice(kind) {
    if (kind === 'inactive') C.showErrors(form(), [], 'This account has been deactivated. Contact the administrator.');
    if (kind === 'reset') {
      const ok = document.createElement('div');
      ok.className = 'form-alert ok'; ok.setAttribute('role', 'status');
      ok.textContent = 'Password changed. Log in with your new password.';
      form().prepend(ok);
    }
  }

  /** Shows the one-click demo accounts box; clicking one fills the form. */
  function showDemoAccounts() {
    C.$('#demoBox').hidden = false;
    C.$$('#demoBox button').forEach((b) => b.addEventListener('click', () => {
      form().email.value = b.dataset.email; form().password.value = b.dataset.pw;
      form().querySelector('[type=submit]').focus();
    }));
  }

  window.Views.login = {
    render: C.renderScaleMotif,
    showNotice,
    showDemoAccounts,
    onSubmit: (handler) => C.onFormSubmit(form(), handler),
    showErrors: (errors, summary) => C.showErrors(form(), errors, summary),
    setBusy: (on) => C.busy(form().querySelector('[type=submit]'), on, 'Logging in…'),
  };
})();
