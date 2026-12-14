/**
 * COMMON CONTROLLER: what every page does when it opens.
 *   App.startPage({ role, active })  check the login (FR-02), draw the header
 *                                    and footer, and wire up "Log out"
 *   App.startPublicPage()            same for pages anyone can open
 */
(function () {
  'use strict';
  const Api = window.TudieApi;
  const Prefs = window.TudiePreferences;
  const View = window.Views.common;

  const homeFor = (user) => (user.role === 'admin' ? 'admin.html' : 'dashboard.html');
  const stay = () => new Promise(() => {}); // used after a redirect: the page stops here

  async function drawShell(user, active) {
    View.applyTextSize(Prefs.get().textSize);
    View.renderShell(user, active);
    View.onLogout(async () => { await Api.logout(); location.href = 'login.html'; });
    const mode = await Api.mode();
    View.renderModeNote(mode);
    View.onResetDemo(async () => {
      if (await View.confirmDialog('This resets all demo data in this browser and logs you out.', 'Reset demo data', true)) {
        await Api.resetDemo();
        Api.endSession();
        location.href = 'login.html';
      }
    });
  }

  /** For pages that need a login. role: 'patient', 'admin', or null for either. Returns the user. */
  async function startPage({ role = null, active = '' } = {}) {
    View.applyTextSize(Prefs.get().textSize);
    if (!Api.token()) {
      location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search));
      return stay();
    }
    let user;
    try {
      user = await Api.me();
    } catch (e) {
      if (e.status === 401 || e.status === 403) {
        Api.endSession();
        location.replace('login.html' + (e.status === 403 ? '?reason=inactive' : ''));
        return stay();
      }
      throw e;
    }
    Api.setUser(user);
    if (role && user.role !== role) { location.replace(homeFor(user)); return stay(); }
    await drawShell(user, active);
    return user;
  }

  /** For pages anyone can open. With redirectIfLoggedIn, a logged-in user goes to their home page. */
  async function startPublicPage({ redirectIfLoggedIn = false } = {}) {
    if (redirectIfLoggedIn && Api.token()) {
      try { const user = await Api.me(); location.replace(homeFor(user)); return stay(); } catch (e) { /* not logged in after all */ }
    }
    await drawShell(null, '');
  }

  /** Redraws the header (e.g. after the user changes their name). */
  const refreshShell = (user, active) => drawShell(user, active);

  window.App = { startPage, startPublicPage, refreshShell, homeFor };
})();
