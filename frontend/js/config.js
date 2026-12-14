/*
 * Tudie frontend configuration.
 *
 * mode:
 *   'auto' – use the Express API if `${apiBase}/health` answers, otherwise the
 *            in-browser demo server (localStorage). Checked once per tab session.
 *   'api'  – always use the Express API (Supabase + Python ML service).
 *   'demo' – always use the in-browser demo server. No backend required.
 */
window.TUDIE_CONFIG = {
  mode: 'auto',
  apiBase: '/api',
};
