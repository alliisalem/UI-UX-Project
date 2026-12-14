/**
 * DRAFT MODEL: what the patient typed on the dashboard (description, pain now),
 * kept for this browser tab until the questionnaire picks it up.
 */
(function () {
  'use strict';
  const KEY = 'tudie-draft';

  function get() {
    try { return JSON.parse(sessionStorage.getItem(KEY) || '{}'); } catch (e) { return {}; }
  }
  function save(changes) {
    try { sessionStorage.setItem(KEY, JSON.stringify({ ...get(), ...changes })); } catch (e) { /* storage blocked */ }
  }
  /** Returns the draft and clears it, so it is used once. */
  function take() {
    const d = get();
    try { sessionStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    return d;
  }

  window.TudieDraft = { get, save, take };
})();
