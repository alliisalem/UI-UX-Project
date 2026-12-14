/**
 * PREFERENCES MODEL: settings saved on this device only (country, text size),
 * and the emergency numbers for each country.
 */
(function () {
  'use strict';
  const KEY = 'tudie-prefs';
  const DEFAULTS = { country: 'EG', textSize: 'standard' };

  const COUNTRIES = {
    EG: { label: 'Egypt', ambulance: '123' },
    AE: { label: 'United Arab Emirates', ambulance: '998' },
    SA: { label: 'Saudi Arabia', ambulance: '997' },
    GB: { label: 'United Kingdom', ambulance: '999' },
    US: { label: 'United States', ambulance: '911' },
    OTHER: { label: 'Somewhere else', ambulance: null },
  };

  function get() {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return { ...DEFAULTS }; }
  }
  function save(changes) {
    const next = { ...get(), ...changes };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (e) { /* storage blocked: keep defaults */ }
    return next;
  }
  /** The emergency contact for the saved country: { label, ambulance } */
  function emergency() {
    return COUNTRIES[get().country] || COUNTRIES.OTHER;
  }

  window.TudiePreferences = { COUNTRIES, get, save, emergency };
})();
