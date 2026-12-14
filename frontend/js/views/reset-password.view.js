/** RESET PASSWORD VIEW */
(function () {
  'use strict';
  const C = window.Views.common;
  const form = () => C.$('#resetForm');

  window.Views.resetPassword = {
    render: C.renderScaleMotif,
    showBadLink(message) {
      form().innerHTML = `<div class="form-alert error" role="alert">${C.esc(message)}</div>
        <a class="btn btn-dark btn-block" href="forgot-password.html">Send a new reset link</a>`;
    },
    onSubmit: (handler) => C.onFormSubmit(form(), handler),
    showErrors: (errors, summary) => C.showErrors(form(), errors, summary),
    setBusy: (on) => C.busy(form().querySelector('[type=submit]'), on, 'Saving…'),
  };
})();
