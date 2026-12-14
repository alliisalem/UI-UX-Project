/** FORGOT PASSWORD VIEW */
(function () {
  'use strict';
  const C = window.Views.common;
  const form = () => C.$('#forgotForm');

  window.Views.forgotPassword = {
    render: C.renderScaleMotif,
    onSubmit: (handler) => C.onFormSubmit(form(), handler),
    showErrors: (errors, summary) => C.showErrors(form(), errors, summary),
    setBusy: (on) => C.busy(form().querySelector('[type=submit]'), on, 'Sending…'),
    showSent(message) {
      form().innerHTML = `<div class="form-alert ok" role="status">${C.esc(message)}</div>
        <p class="small muted">The link works once and expires after an hour. No email? Wait a minute, check spam, then try again.</p>`;
    },
  };
})();
