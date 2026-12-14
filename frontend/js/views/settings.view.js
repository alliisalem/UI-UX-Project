/** SETTINGS VIEW: Profile, Preferences and Password tabs. */
(function () {
  'use strict';
  const C = window.Views.common;
  const { $, esc } = C;
  let tabs;

  const GENDERS = [['female', 'Female'], ['male', 'Male'], ['other', 'Other'], ['prefer_not', 'Prefer not to say']];

  function setup() { tabs = C.setupTabs(); }
  const showTab = (id) => tabs.select(id);
  const hideProfileTab = () => tabs.remove('tab-profile');
  const firstTab = () => tabs.ids()[0];

  // ---- Profile tab (FR-03)
  function renderProfile(p) {
    $('#profileForm').innerHTML = `
      <div class="field"><label for="email">Email</label><input id="email" type="email" value="${esc(p.email)}" readonly aria-describedby="emailHint">
        <p class="hint" id="emailHint" style="margin-top:.4rem">Your email is your login and can't be changed here.</p></div>
      <div class="field"><label for="full_name">Full name</label><input id="full_name" name="full_name" type="text" maxlength="100" value="${esc(p.full_name)}" autocomplete="name"></div>
      <div class="field"><label for="date_of_birth">Date of birth</label><input id="date_of_birth" name="date_of_birth" type="date" value="${esc(p.date_of_birth || '')}" max="${new Date().toISOString().slice(0, 10)}"></div>
      <div class="field"><label for="gender">Gender</label>
        <select id="gender" name="gender">
          <option value="">Not specified</option>
          ${GENDERS.map(([v, l]) => `<option value="${v}"${p.gender === v ? ' selected' : ''}>${l}</option>`).join('')}
        </select></div>
      <p class="small muted">Member since ${esc(C.fmtDate(p.created_at))}.</p>
      <button class="btn btn-dark" type="submit">Save profile</button>`;
  }

  // ---- Preferences tab: countries [{ code, label, ambulance }]
  function renderPreferences(prefs, countries) {
    const f = $('#prefsForm');
    f.country.innerHTML = countries.map((c) => `<option value="${c.code}"${prefs.country === c.code ? ' selected' : ''}>${esc(c.label)}${c.ambulance ? ` (ambulance ${c.ambulance})` : ''}</option>`).join('');
    f.querySelector(`input[name="textSize"][value="${prefs.textSize}"]`).checked = true;
  }

  // Each form: onXxx(handler(values)), showXxxErrors, setXxxBusy
  const form = (id, busyText) => ({
    onSubmit: (handler) => C.onFormSubmit($(id), handler),
    showErrors: (errors, summary) => C.showErrors($(id), errors, summary),
    setBusy: (on) => C.busy($(id).querySelector('[type=submit]'), on, busyText),
    reset: () => $(id).reset(),
  });

  window.Views.settings = {
    setup, showTab, hideProfileTab, firstTab, renderProfile, renderPreferences,
    profileForm: form('#profileForm', 'Saving…'),
    prefsForm: form('#prefsForm', 'Saving…'),
    passwordForm: form('#passwordForm', 'Changing…'),
    showProfileError: (e) => C.pageError($('#profileForm'), e),
    applyTextSize: C.applyTextSize,
    toast: C.toast,
  };
})();
