/*
 * API MODEL: every request to the server goes through this file.
 * In 'api' mode requests go to the Express REST API (JSON over HTTP/HTTPS,
 * Bearer token from Supabase Auth). In 'demo' mode the same requests are
 * answered by js/models/demo-server.js inside the browser.
 */
(function () {
  'use strict';
  const cfg = window.TUDIE_CONFIG || { mode: 'auto', apiBase: '/api' };
  const TOKEN_KEY = 'tudie-token';
  const REFRESH_KEY = 'tudie-refresh';
  const USER_KEY = 'tudie-user';
  const MODE_KEY = 'tudie-mode';
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  };

  class ApiError extends Error {
    constructor(status, data) {
      super((data && data.message) || 'Request failed');
      this.status = status;
      this.errors = (data && data.errors) || [];
      this.data = data || {};
    }
  }

  let modePromise = null;
  function resolveMode() {
    if (cfg.mode === 'api' || cfg.mode === 'demo') return Promise.resolve(cfg.mode);
    if (modePromise) return modePromise;
    let cached = null;
    try { cached = sessionStorage.getItem(MODE_KEY); } catch (e) { /* ignore */ }
    if (cached) return (modePromise = Promise.resolve(cached));
    modePromise = (async () => {
      let mode = 'demo';
      if (location.protocol.startsWith('http')) {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 1500);
          const r = await fetch(cfg.apiBase + '/health', { signal: ctrl.signal });
          clearTimeout(t);
          if (r.ok && (await r.json()).service === 'tudie-api') mode = 'api';
        } catch (e) { /* no backend reachable */ }
      }
      try { sessionStorage.setItem(MODE_KEY, mode); } catch (e) { /* ignore */ }
      return mode;
    })();
    return modePromise;
  }

  // Access tokens expire (Supabase: ~1 hour). On a 401, swap the refresh token for a new
  // session once, then retry. Parallel requests share one refresh.
  let refreshing = null;
  function refreshSession() {
    if (!refreshing) {
      const rt = store.get(REFRESH_KEY);
      refreshing = (rt ? send('POST', '/auth/refresh', { refresh_token: rt }, null) : Promise.resolve({ status: 401, data: {} }))
        .then(({ status, data }) => {
          if (status === 200 && data.token) { startSession(data); return true; }
          return false;
        })
        .catch(() => false)
        .finally(() => { setTimeout(() => { refreshing = null; }, 0); });
    }
    return refreshing;
  }

  async function send(method, path, body, token) {
    const mode = await resolveMode();
    if (mode === 'demo') return window.TudieDemoServer.handle(method, path, body, token);
    let res;
    try {
      res = await fetch(cfg.apiBase + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      throw new ApiError(0, { message: 'Tudie cannot reach the server. Check your connection and try again.' });
    }
    return { status: res.status, data: await res.json().catch(() => ({})) };
  }

  const NO_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/forgot', '/auth/reset'];
  async function request(method, path, body, retried) {
    const token = store.get(TOKEN_KEY);
    const { status, data } = await send(method, path, body, token);
    if (status === 401 && !retried && !NO_REFRESH.includes(path) && store.get(REFRESH_KEY)) {
      if (await refreshSession()) return request(method, path, body, true);
    }
    if (status === 401 && !NO_REFRESH.includes(path)) endSession();
    if (status < 200 || status >= 300) throw new ApiError(status, data);
    return data;
  }

  function startSession(s) {
    store.set(TOKEN_KEY, s.token);
    if (s.refresh_token) store.set(REFRESH_KEY, s.refresh_token);
    if (s.user) store.set(USER_KEY, JSON.stringify(s.user));
  }
  function endSession() { store.set(TOKEN_KEY, null); store.set(REFRESH_KEY, null); store.set(USER_KEY, null); }


  const enc = encodeURIComponent;
  const Api = {
    ApiError,
    mode: resolveMode,
    token: () => store.get(TOKEN_KEY),
    cachedUser: () => { try { return JSON.parse(store.get(USER_KEY)); } catch (e) { return null; } },
    /** Save a session returned by login/register/refresh: { token, refresh_token, user }. */
    startSession,
    endSession,
    /** Update the cached user (e.g. after editing the profile). */
    setUser(user) { store.set(USER_KEY, user ? JSON.stringify(user) : null); },

    register: (b) => request('POST', '/auth/register', b),
    login: (b) => request('POST', '/auth/login', b),
    logout: () => request('POST', '/auth/logout').catch(() => null).finally(endSession),
    forgotPassword: (email) => request('POST', '/auth/forgot', { email }),
    resetPassword: (access_token, password) => request('POST', '/auth/reset', { access_token, password }),
    changePassword: (current_password, new_password) => request('PUT', '/auth/password', { current_password, new_password }),
    me: () => request('GET', '/me'),

    getProfile: () => request('GET', '/profile'),
    updateProfile: (b) => request('PUT', '/profile', b),

    listSymptoms: () => request('GET', '/symptoms'),
    startAssessment: () => request('POST', '/assessments'),
    submitAssessment: (id, answers) => request('POST', `/assessments/${enc(id)}/submit`, answers),
    listAssessments: () => request('GET', '/assessments'),
    getAssessment: (id) => request('GET', `/assessments/${enc(id)}`),

    adminOverview: () => request('GET', '/admin/overview'),
    adminAccounts: () => request('GET', '/admin/accounts'),
    adminUpdateAccount: (id, b) => request('PATCH', `/admin/accounts/${enc(id)}`, b),
    adminSymptoms: () => request('GET', '/admin/symptoms'),
    adminCreateSymptom: (b) => request('POST', '/admin/symptoms', b),
    adminUpdateSymptom: (id, b) => request('PUT', `/admin/symptoms/${enc(id)}`, b),
    adminSetSymptomStatus: (id, is_active) => request('PATCH', `/admin/symptoms/${enc(id)}/status`, { is_active }),
    adminModels: () => request('GET', '/admin/models'),
    adminCreateModel: (b) => request('POST', '/admin/models', b),
    adminUpdateModel: (id, b) => request('PUT', `/admin/models/${enc(id)}`, b),
    adminActivateModel: (id, is_active) => request('POST', `/admin/models/${enc(id)}/activate`, { is_active }),

    resetDemo: () => request('POST', '/demo/reset'),
  };

  window.TudieApi = Api;
})();
