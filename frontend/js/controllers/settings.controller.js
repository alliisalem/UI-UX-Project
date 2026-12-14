/**
 * SETTINGS CONTROLLER
 *   Profile      patients only, saved to the database (FR-03)
 *   Preferences  saved on this device (country for emergency numbers, text size)
 *   Password     any user, checked and stored by Supabase Auth
 */
(async function () {
  'use strict';
  const View = window.Views.settings;
  const Api = window.TudieApi;
  const Prefs = window.TudiePreferences;
  const Account = window.TudieAccount;

  const user = await window.App.startPage({ active: 'settings' });
  View.setup();

  // ---- Password
  View.passwordForm.onSubmit(async (v) => {
    const errors = [];
    if (!v.current_password) errors.push({ field: 'current_password', message: 'Enter your current password.' });
    errors.push(...Account.newPasswordErrors(v.new_password, v.confirm_password, { password: 'new_password', confirm: 'confirm_password' }));
    if (errors.length) return View.passwordForm.showErrors(errors);
    View.passwordForm.setBusy(true);
    try {
      await Api.changePassword(v.current_password, v.new_password);
      View.passwordForm.reset();
      View.toast('Password changed');
    } catch (err) {
      View.passwordForm.showErrors(err.errors, err.errors && err.errors.length ? null : err.message);
    }
    View.passwordForm.setBusy(false);
  });

  // ---- Preferences
  View.renderPreferences(Prefs.get(), Object.entries(Prefs.COUNTRIES).map(([code, c]) => ({ code, ...c })));
  View.prefsForm.onSubmit((v) => {
    const saved = Prefs.save({ country: v.country, textSize: v.textSize });
    View.applyTextSize(saved.textSize);
    View.toast('Preferences saved');
  });

  // ---- Profile (patients only)
  if (user.role !== 'patient') View.hideProfileTab();
  View.showTab(location.hash === '#password' ? 'tab-password' : View.firstTab());
  if (user.role !== 'patient') return;

  try { View.renderProfile(await Api.getProfile()); } catch (e) { return View.showProfileError(e); }
  View.profileForm.onSubmit(async (v) => {
    View.profileForm.setBusy(true);
    try {
      await Api.updateProfile({ full_name: v.full_name, date_of_birth: v.date_of_birth || null, gender: v.gender || null });
      View.toast('Profile saved');
      const me = await Api.me();
      Api.setUser(me);
      await window.App.refreshShell(me, 'settings');
    } catch (err) {
      View.profileForm.showErrors(err.errors, err.errors && err.errors.length ? null : err.message);
    }
    View.profileForm.setBusy(false);
  });
})();
