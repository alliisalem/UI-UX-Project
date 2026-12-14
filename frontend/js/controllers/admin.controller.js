/**
 * ADMIN CONTROLLER (FR-11 – FR-14): loads each tab's data from the API,
 * filters it, and carries out the admin's actions.
 */
(async function () {
  'use strict';
  const View = window.Views.admin;
  const Api = window.TudieApi;
  const CAT = window.TudieCatalogue;

  const me = await window.App.startPage({ role: 'admin', active: 'admin' });

  const SYMPTOM_CATEGORIES = [...Object.entries(CAT.categories).map(([key, c]) => ({ key, label: c.short })), { key: 'warning', label: 'Urgent warning sign' }];
  const categoryLabel = (key) => (SYMPTOM_CATEGORIES.find((c) => c.key === key) || { label: key }).label;
  const errorToast = (err) => View.toast(err.message, 'error');

  async function refreshStats() {
    try { View.renderStats(await Api.adminOverview()); } catch (e) { View.renderStats(null); }
  }

  // ---------------- FR-11 accounts
  async function loadAccounts() {
    View.showLoading('panel-accounts', 'Loading accounts…');
    let rows;
    try { rows = await Api.adminAccounts(); } catch (e) { return View.showPanelError('panel-accounts', e); }
    let search = '';
    const draw = () => {
      const q = search.trim().toLowerCase();
      View.renderAccounts(rows
        .filter((r) => !q || r.full_name.toLowerCase().includes(q) || r.email.includes(q))
        .map((r) => ({ id: r.account_id, name: r.full_name, email: r.email, role: r.role, created: r.created_at, active: r.is_active, isMe: r.account_id === me.account_id })));
    };
    View.renderAccountsPanel();
    draw();
    View.onAccountSearch((q) => { search = q; draw(); });
    View.onAccountAction(async ({ action, id }) => {
      const r = rows.find((x) => x.account_id === id);
      if (action === 'toggle') {
        if (r.is_active && !(await View.confirm(`${r.full_name} will be logged out and won't be able to log in until reactivated.`, 'Deactivate account', true))) return;
        try {
          await Api.adminUpdateAccount(id, { is_active: !r.is_active });
          r.is_active = !r.is_active;
          draw(); refreshStats();
          View.toast(r.is_active ? 'Account activated' : 'Account deactivated');
        } catch (err) { errorToast(err); }
      }
      if (action === 'edit') {
        View.openAccountDialog({ name: r.full_name, email: r.email }, async ({ full_name }) => {
          await Api.adminUpdateAccount(id, { full_name });
          r.full_name = full_name.trim();
          draw();
          View.toast('Account updated');
        });
      }
    });
  }

  // ---------------- FR-12 symptom catalogue
  async function loadSymptoms() {
    View.showLoading('panel-symptoms', 'Loading catalogue…');
    let rows;
    try { rows = await Api.adminSymptoms(); } catch (e) { return View.showPanelError('panel-symptoms', e); }
    let filter = { category: '', search: '' };
    const draw = () => {
      const q = filter.search.trim().toLowerCase();
      View.renderSymptoms(rows
        .filter((r) => (!filter.category || r.category === filter.category) && (!q || r.symptom_name.toLowerCase().includes(q)))
        .map((r) => ({ id: r.symptom_id, name: r.symptom_name, description: r.description || '', categoryLabel: categoryLabel(r.category), code: r.code, active: r.is_active })));
    };
    View.renderSymptomsPanel(SYMPTOM_CATEGORIES);
    draw();
    View.onSymptomFilter((f) => { filter = f; draw(); });
    View.onSymptomAction(async ({ action, id }) => {
      const r = rows.find((x) => x.symptom_id === Number(id));
      if (action === 'add') {
        View.openSymptomDialog(null, SYMPTOM_CATEGORIES, async (v) => {
          rows.push(await Api.adminCreateSymptom(v));
          draw(); refreshStats();
          View.toast('Symptom added');
        });
      }
      if (action === 'edit') {
        View.openSymptomDialog({ name: r.symptom_name, category: r.category, description: r.description || '' }, SYMPTOM_CATEGORIES, async (v) => {
          Object.assign(r, await Api.adminUpdateSymptom(r.symptom_id, v));
          draw();
          View.toast('Symptom updated');
        });
      }
      if (action === 'toggle') {
        try {
          Object.assign(r, await Api.adminSetSymptomStatus(r.symptom_id, !r.is_active));
          draw(); refreshStats();
          View.toast(r.is_active ? 'Symptom activated' : 'Symptom deactivated');
        } catch (err) { errorToast(err); }
      }
    });
  }

  // ---------------- FR-13 models
  /** Turns the pop-up's values into the API body; bad JSON becomes a field error. */
  function modelBody(v) {
    let metrics = null;
    if ((v.metrics || '').trim()) {
      try { metrics = JSON.parse(v.metrics); } catch (e) {
        throw new Api.ApiError(422, { message: 'Please fix the highlighted fields.', errors: [{ field: 'metrics', message: 'This is not valid JSON.' }] });
      }
    }
    return { model_name: v.model_name, model_type: v.model_type, version: (v.version || '').trim(), notes: v.notes, metrics };
  }

  async function loadModels() {
    View.showLoading('panel-models', 'Loading models…');
    let rows;
    try { rows = await Api.adminModels(); } catch (e) { return View.showPanelError('panel-models', e); }
    const draw = () => View.renderModels(rows.map((r) => ({ id: r.model_id, name: r.model_name, notes: r.notes, type: r.model_type, version: r.version, trained: r.trained_at, active: r.is_active })));
    View.renderModelsPanel((await Api.mode()) === 'demo');
    draw();
    View.onModelAction(async ({ action, id }) => {
      const r = rows.find((x) => x.model_id === Number(id));
      if (action === 'add') {
        View.openModelDialog(null, async (v) => {
          rows.push(await Api.adminCreateModel(modelBody(v)));
          draw();
          View.toast('Model registered');
        });
      }
      if (action === 'edit') {
        View.openModelDialog({ name: r.model_name, type: r.model_type, version: r.version, notes: r.notes || '', metricsText: r.metrics ? JSON.stringify(r.metrics, null, 2) : '' }, async (v) => {
          Object.assign(r, await Api.adminUpdateModel(r.model_id, modelBody(v)));
          draw();
          View.toast('Model updated');
        });
      }
      if (action === 'activate' || action === 'deactivate') {
        if (action === 'deactivate' && !(await View.confirm('With no active model, new checks will not produce a result.', 'Deactivate model', true))) return;
        try {
          await Api.adminActivateModel(r.model_id, action === 'activate');
          rows = await Api.adminModels();
          draw(); refreshStats();
          View.toast(action === 'activate' ? 'Model activated' : 'Model deactivated');
        } catch (err) { errorToast(err); }
      }
    });
  }

  // ---------------- FR-14 performance: recorded metrics only, turned into percentages
  async function loadPerformance() {
    View.showLoading('panel-perf', 'Loading…');
    let rows;
    try { rows = await Api.adminModels(); } catch (e) { return View.showPanelError('panel-perf', e); }
    const pct = (v) => (v == null ? null : Math.round(v * 1000) / 10);
    View.renderPerformance(rows.map((m) => {
      const x = m.metrics;
      return {
        name: m.model_name, type: m.model_type, version: m.version, active: m.is_active,
        metrics: !x ? null : {
          bars: [['Accuracy', x.accuracy], ['Precision (macro)', x.precision_macro], ['Recall (macro)', x.recall_macro], ['F1 (macro)', x.f1_macro]].map(([label, v]) => ({ label, pct: pct(v) })),
          perClass: Object.entries(x.f1_per_class || {}).map(([k, v]) => ({ label: (CAT.conditions[k] || {}).label || k, pct: pct(v) })),
          nTrain: x.n_train, nTest: x.n_test, dataset: x.dataset, inferenceMs: x.avg_inference_ms,
        },
      };
    }));
  }

  // ---------------- tabs (the URL hash remembers the open tab, e.g. admin.html#models)
  const loaders = { 'panel-accounts': loadAccounts, 'panel-symptoms': loadSymptoms, 'panel-models': loadModels, 'panel-perf': loadPerformance };
  const tabs = View.setupTabs((panelId, tabId) => {
    history.replaceState(null, '', '#' + tabId.replace('tab-', ''));
    loaders[panelId]();
  });
  refreshStats();
  tabs.select('tab-' + location.hash.slice(1));
})();
