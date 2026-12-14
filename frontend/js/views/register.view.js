/** REGISTER VIEW */
(function () {
  'use strict';
  const C = window.Views.common;
  const form = () => C.$('#registerForm');

  window.Views.register = {
    render() {
      C.renderScaleMotif();
      form().date_of_birth.max = new Date().toISOString().slice(0, 10);
    },
    onSubmit: (handler) => C.onFormSubmit(form(), handler),
    showErrors: (errors, summary) => C.showErrors(form(), errors, summary),
    setBusy: (on) => C.busy(form().querySelector('[type=submit]'), on, 'Creating account…'),
  };
})();
