/**
 * ADMIN VIEW: the four admin tabs (accounts, symptom catalogue, models,
 * model performance), their tables and the add/edit pop-up forms.
 * It reports clicks to the controller as { action, id }.
 */
(function () {
  'use strict';
  const C = window.Views.common;
  const { $, esc } = C;

  const chip = (on, yes, no) => `<span class="chip ${on ? 'active' : 'inactive'}">${on ? yes : no}</span>`;

  /** Replaces a panel with a clean copy so old click handlers don't pile up. */
  function freshPanel(id) {
    const old = $('#' + id);
    const n = old.cloneNode(false);
    old.replaceWith(n);
    return n;
  }
  const showLoading = (id, text) => { freshPanel(id).innerHTML = `<p class="loading">${esc(text)}</p>`; };
  const showPanelError = (id, e) => C.pageError($('#' + id), e);

  /** Sends { action, id } to handler when a button with data-action is clicked inside the panel. */
  function onPanelAction(id, handler) {
    $('#' + id).addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]');
      if (b) handler({ action: b.dataset.action, id: b.dataset.id });
    });
  }

  // ---------------- top numbers
  function renderStats(o) {
    $('#stats').innerHTML = !o ? '' : [
      [`${o.active_accounts} / ${o.accounts}`, 'active accounts'], [o.assessments, 'submitted assessments'],
      [o.active_symptoms, 'active catalogue symptoms'], [o.active_model ? esc(o.active_model.replace('Tudie ', '')) : 'None', 'active model'],
    ].map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join('');
  }

  // ---------------- accounts (FR-11)
  function renderAccountsPanel() {
    freshPanel('panel-accounts').innerHTML = `<div class="toolbar"><label class="sr-only" for="accSearch">Search accounts</label><input type="search" id="accSearch" placeholder="Search by name or email"></div>
      <p class="small muted">Account details only. Patients' assessments are not visible to administrators. Passwords are managed by the authentication service.</p>
      <div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody id="accBody"></tbody></table></div>`;
  }
  /** rows: [{ id, name, email, role, created, active, isMe }] */
  function renderAccounts(rows) {
    $('#accBody').innerHTML = rows.map((r) => `<tr>
        <td><strong>${esc(r.name)}</strong>${r.isMe ? ' <span class="muted small">(you)</span>' : ''}</td><td>${esc(r.email)}</td>
        <td>${r.role === 'admin' ? 'Administrator' : 'Patient'}</td><td>${esc(C.fmtDate(r.created))}</td>
        <td>${chip(r.active, 'Active', 'Deactivated')}</td>
        <td><div class="actions"><button class="btn btn-ghost btn-sm" data-action="edit" data-id="${esc(r.id)}">Edit name</button>
          ${r.isMe ? '' : `<button class="btn ${r.active ? 'btn-danger' : 'btn-ghost'} btn-sm" data-action="toggle" data-id="${esc(r.id)}">${r.active ? 'Deactivate' : 'Activate'}</button>`}</div></td></tr>`).join('')
      || '<tr><td colspan="6" class="muted">No accounts match.</td></tr>';
  }
  const onAccountSearch = (handler) => $('#accSearch').addEventListener('input', (e) => handler(e.target.value));
  const onAccountAction = (handler) => onPanelAction('panel-accounts', handler);

  // ---------------- symptom catalogue (FR-12): categories [{ key, label }]
  function renderSymptomsPanel(categories) {
    freshPanel('panel-symptoms').innerHTML = `<div class="toolbar">
        <label class="sr-only" for="symCat">Category</label><select id="symCat"><option value="">All categories</option>${categories.map((c) => `<option value="${c.key}">${esc(c.label)}</option>`).join('')}</select>
        <label class="sr-only" for="symSearch">Search symptoms</label><input type="search" id="symSearch" placeholder="Search symptoms">
        <button class="btn btn-primary btn-sm" data-action="add" style="margin-left:auto">Add symptom</button></div>
      <p class="small muted">Deactivated symptoms stop appearing in new checks but stay linked to past assessments. New symptoms are stored and shown in the catalogue; the model only uses symptoms it was trained on.</p>
      <div class="table-wrap"><table><thead><tr><th>Symptom</th><th>Category</th><th>Code</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody id="symBody"></tbody></table></div>`;
  }
  /** rows: [{ id, name, description, categoryLabel, code, active }] */
  function renderSymptoms(rows) {
    $('#symBody').innerHTML = rows.map((r) => `<tr>
        <td><strong>${esc(r.name)}</strong><br><span class="muted small">${esc(r.description)}</span></td>
        <td>${esc(r.categoryLabel)}</td><td><code class="small">${esc(r.code)}</code></td>
        <td>${chip(r.active, 'Active', 'Inactive')}</td>
        <td><div class="actions"><button class="btn btn-ghost btn-sm" data-action="edit" data-id="${r.id}">Edit</button>
          <button class="btn ${r.active ? 'btn-danger' : 'btn-ghost'} btn-sm" data-action="toggle" data-id="${r.id}">${r.active ? 'Deactivate' : 'Activate'}</button></div></td></tr>`).join('')
      || '<tr><td colspan="5" class="muted">No symptoms match.</td></tr>';
  }
  function onSymptomFilter(handler) {
    const fire = () => handler({ category: $('#symCat').value, search: $('#symSearch').value });
    $('#symCat').addEventListener('change', fire);
    $('#symSearch').addEventListener('input', fire);
  }
  const onSymptomAction = (handler) => onPanelAction('panel-symptoms', handler);

  // ---------------- models (FR-13)
  function renderModelsPanel(isDemo) {
    freshPanel('panel-models').innerHTML = `<div class="toolbar"><button class="btn btn-primary btn-sm" data-action="add" style="margin-left:auto">Register model</button></div>
      ${isDemo ? '<p class="small muted">Demo mode: only the Logistic Regression model can run in the browser. Activating another model shows how Tudie handles an unavailable prediction service — no result is invented.</p>' : ''}
      <div class="table-wrap"><table><thead><tr><th>Model</th><th>Type</th><th>Version</th><th>Trained</th><th>Status</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody id="modelBody"></tbody></table></div>`;
  }
  /** rows: [{ id, name, notes, type, version, trained, active }] */
  function renderModels(rows) {
    $('#modelBody').innerHTML = rows.map((r) => `<tr>
        <td><strong>${esc(r.name)}</strong>${r.notes ? `<br><span class="muted small">${esc(r.notes)}</span>` : ''}</td><td>${esc(r.type)}</td><td>${esc(r.version)}</td>
        <td>${esc(C.fmtDate(r.trained))}</td>
        <td>${chip(r.active, 'Active', 'Inactive')}</td>
        <td><div class="actions"><button class="btn btn-ghost btn-sm" data-action="edit" data-id="${r.id}">Edit</button>
          ${r.active ? `<button class="btn btn-danger btn-sm" data-action="deactivate" data-id="${r.id}">Deactivate</button>` : `<button class="btn btn-ghost btn-sm" data-action="activate" data-id="${r.id}">Set active</button>`}</div></td></tr>`).join('');
  }
  const onModelAction = (handler) => onPanelAction('panel-models', handler);

  // ---------------- performance (FR-14)
  /** cards: [{ name, type, version, active, metrics: null | { bars:[{label,pct}], perClass:[{label,pct}], nTrain, nTest, dataset, inferenceMs } }] */
  function renderPerformance(cards) {
    const bar = (label, v) => `<div class="bar-row"><span>${esc(label)}</span><div class="meter"><i style="width:${v ?? 0}%"></i></div><span class="val">${v == null ? '—' : v + '%'}</span></div>`;
    freshPanel('panel-perf').innerHTML = `<p class="small muted" style="max-width:80ch">Metrics shown exactly as recorded at training time — Tudie never calculates or invents them. They were measured on a held-out set of <strong>synthetic</strong> data, so they overstate real-world performance. Score calibration has not been evaluated.</p>
      <div class="perf-grid">${cards.map((m) => `<section class="panel perf-card${m.active ? ' active-model' : ''}"><div class="panel-head"><h3>${esc(m.name)}</h3>${m.active ? '<span class="chip active">Active</span>' : ''}</div>
          <p class="small muted">${esc(m.type)}, version ${esc(m.version)}</p>
          ${m.metrics ? `<div class="bars">${m.metrics.bars.map((b) => bar(b.label, b.pct)).join('')}</div>
            <p class="small muted" style="margin:1rem 0 0">Trained on ${m.metrics.nTrain ?? '—'} cases, tested on ${m.metrics.nTest ?? '—'}. Dataset: ${esc(m.metrics.dataset || 'not recorded')}. Average inference ${m.metrics.inferenceMs ?? '—'} ms per case.</p>
            ${m.metrics.perClass.length ? `<details style="margin-top:.75rem"><summary style="cursor:pointer;font-weight:700">F1 by result category</summary><div class="bars" style="margin-top:.75rem">${m.metrics.perClass.map((b) => bar(b.label, b.pct)).join('')}</div></details>` : ''}`
            : '<p class="muted">No evaluation metrics have been recorded for this model.</p>'}
        </section>`).join('')}</div>`;
  }

  // ---------------- pop-up forms
  /**
   * Opens a pop-up form. onSave(values) may return a promise; if it throws an
   * error with .errors, they are shown next to the fields and the form stays open.
   */
  function openDialog(title, fieldsHtml, onSave, saveLabel) {
    const dlg = $('#dlg');
    dlg.innerHTML = `<form method="dialog" novalidate><h2>${esc(title)}</h2>${fieldsHtml}
      <div class="dialog-actions"><button class="btn btn-ghost" type="button" id="dlgCancel">Cancel</button><button class="btn btn-dark" type="submit">${esc(saveLabel || 'Save')}</button></div></form>`;
    const form = $('form', dlg);
    $('#dlgCancel').addEventListener('click', () => dlg.close());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      C.clearErrors(form);
      const btn = form.querySelector('[type=submit]');
      C.busy(btn, true, 'Saving…');
      try { await onSave(C.formValues(form)); dlg.close(); }
      catch (err) { C.busy(btn, false); C.showErrors(form, err.errors, err.errors && err.errors.length ? null : err.message); }
    });
    dlg.showModal();
    const first = form.querySelector('input:not([readonly]), select, textarea'); if (first) first.focus();
  }

  function openAccountDialog(acc, onSave) {
    openDialog('Edit account', `<div class="field"><label for="d_name">Full name</label><input id="d_name" name="full_name" value="${esc(acc.name)}" maxlength="100"></div>
      <div class="field"><label for="d_email">Email</label><input id="d_email" value="${esc(acc.email)}" readonly></div>`, onSave);
  }

  /** s: null to add, or { name, category, description } to edit */
  function openSymptomDialog(s, categories, onSave) {
    openDialog(s ? 'Edit symptom' : 'Add symptom', `<div class="field"><label for="d_sn">Name</label><input id="d_sn" name="symptom_name" maxlength="80" value="${esc(s ? s.name : '')}"></div>
      <div class="field"><label for="d_sc">Category</label><select id="d_sc" name="category"><option value="">Choose…</option>${categories.map((c) => `<option value="${c.key}"${s && s.category === c.key ? ' selected' : ''}>${esc(c.label)}</option>`).join('')}</select></div>
      <div class="field"><label for="d_sd">Description</label><textarea id="d_sd" name="description" maxlength="300" style="min-height:80px">${esc(s ? s.description : '')}</textarea></div>`,
    onSave, s ? 'Save' : 'Add symptom');
  }

  /** m: null to register, or { name, type, version, notes, metricsText } to edit */
  function openModelDialog(m, onSave) {
    openDialog(m ? 'Edit model' : 'Register model', `<div class="field"><label for="d_mn">Model name</label><input id="d_mn" name="model_name" value="${esc(m ? m.name : '')}"></div>
      <div class="two-col"><div class="field"><label for="d_mt">Model type</label><input id="d_mt" name="model_type" placeholder="RandomForestClassifier" value="${esc(m ? m.type : '')}"></div>
      <div class="field"><label for="d_mv">Version</label><input id="d_mv" name="version" placeholder="1.0.0" value="${esc(m ? m.version : '')}"></div></div>
      <div class="field"><label for="d_mno">Notes</label><input id="d_mno" name="notes" value="${esc(m ? m.notes : '')}"></div>
      <div class="field"><label for="d_mm">Evaluation metrics (JSON)</label><p class="hint">Paste the metrics recorded by train.py. Leave empty if not evaluated yet.</p>
        <textarea id="d_mm" name="metrics" style="min-height:120px;font-family:ui-monospace,monospace;font-size:.85rem">${esc(m ? m.metricsText : '')}</textarea></div>`,
    onSave, m ? 'Save' : 'Register model');
  }

  window.Views.admin = {
    setupTabs: C.setupTabs, showLoading, showPanelError, renderStats,
    renderAccountsPanel, renderAccounts, onAccountSearch, onAccountAction, openAccountDialog,
    renderSymptomsPanel, renderSymptoms, onSymptomFilter, onSymptomAction, openSymptomDialog,
    renderModelsPanel, renderModels, onModelAction, openModelDialog,
    renderPerformance,
    confirm: C.confirmDialog, toast: C.toast,
  };
})();
