/**
 * COMMON VIEW: pieces every page draws: header, footer, chips, icons,
 * pain scale, toasts, form error messages and confirmation dialogs.
 * Views only draw and report clicks; they never fetch data or apply rules.
 */
(function () {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];

  /** Larger text setting (NFR-10). */
  function applyTextSize(size) { document.documentElement.classList.toggle('text-lg', size === 'large'); }

  // ---------- formatting ----------
  const fmtDate = (iso, opts) => (iso ? new Date(iso).toLocaleDateString(undefined, opts || { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
  const score100 = (s) => Math.round((Number(s) || 0) * 100);
  const URGENCY_SHORT = { emergency: 'Emergency care now', urgent: 'Get help today', soon: 'See a doctor soon', routine: 'Routine check if needed', self_care: 'Self-care' };
  const urgencyChip = (level) => `<span class="chip ${esc(level)}">${esc(URGENCY_SHORT[level] || level)}</span>`;
  const STATUS = { completed: ['Result ready', 'self_care'], urgent: ['Urgent guidance', 'urgent'], failed: ['No result produced', 'inactive'], submitted: ['Processing', 'neutral'], started: ['Not submitted', 'inactive'] };
  const statusChip = (s, safetyLevel) => {
    if (s === 'urgent') return urgencyChip(safetyLevel || 'urgent');
    const [label, cls] = STATUS[s] || [s, 'neutral'];
    return `<span class="chip ${cls}">${esc(label)}</span>`;
  };

  const ICONS = {
    injury: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="8.5" width="19" height="7" rx="3.5" transform="rotate(-40 12 12)"/><path d="M10 10.5h.01M12 12h.01M14 13.5h.01M12 9.5h.01M12 14.5h.01"/></svg>',
    headache: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20v-3.2A7 7 0 1 1 18.5 11l1.5 3h-2v3a2 2 0 0 1-2 2h-2v1"/><path d="M9.5 7.5l2 2-2 2 2 2"/></svg>',
    respiratory: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v9"/><path d="M12 9c-1.5 1-3 1.5-3 1.5"/><path d="M12 9c1.5 1 3 1.5 3 1.5"/><path d="M8.5 6.5C5 7 3 12 3 16.5 3 19 4.5 20 6 20c2.5 0 3.5-2 3.5-5V9"/><path d="M15.5 6.5C19 7 21 12 21 16.5c0 2.5-1.5 3.5-3 3.5-2.5 0-3.5-2-3.5-5V9"/></svg>',
    digestive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3v3.5A3.5 3.5 0 0 0 12.5 10H15a5 5 0 0 1 5 5v0a6 6 0 0 1-6 6H9.5A5.5 5.5 0 0 1 4 15.5V14a3 3 0 0 1 3-3"/></svg>',
  };
  const categoryIcon = (cat) => `<span class="cat-icon ${esc(cat)}" aria-hidden="true">${ICONS[cat] || ICONS.injury}</span>`;
  const INFO_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>';
  const infoNotice = (text) => `<div class="notice" role="note">${INFO_ICON}<p>${text}</p></div>`;
  const BRAND_MARK = '<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#16243A"/><rect x="6" y="18" width="4" height="7" rx="1.5" fill="#2e8b6e"/><rect x="11.3" y="14" width="4" height="11" rx="1.5" fill="#a69228"/><rect x="16.6" y="10" width="4" height="15" rx="1.5" fill="#c85c16"/><rect x="21.9" y="6" width="4" height="19" rx="1.5" fill="#9b90ff"/></svg>';

  // ---------- shell ----------
  function renderShell(user, active) {
    const header = $('#app-header');
    const footer = $('#app-footer');
    if (header) {
      let nav = '';
      let right = '';
      if (user) {
        const links = user.role === 'admin'
          ? [['admin.html', 'Admin dashboard', 'admin']]
          : [['dashboard.html', 'Dashboard', 'dashboard'], ['assessment.html', 'New check', 'assessment'], ['history.html', 'History', 'history']];
        nav = `<nav class="main-nav" aria-label="Main">${links.map(([href, label, key]) => `<a href="${href}"${key === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
        const initials = user.full_name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
        right = `<div class="account-menu">
          <button class="avatar-btn" id="avatarBtn" aria-haspopup="true" aria-expanded="false" aria-controls="accountPanel" title="Account">${esc(initials)}</button>
          <div class="menu-panel" id="accountPanel" hidden>
            <div class="who"><strong>${esc(user.full_name)}</strong><span class="muted small">${esc(user.email)}</span></div>
            <a href="settings.html">${user.role === 'patient' ? 'Settings' : 'Settings and password'}</a>
            <button type="button" id="logoutBtn">Log out</button>
          </div></div>`;
        if (user.role === 'patient') document.body.classList.add('has-bottom-nav');
      } else {
        right = `<div class="public-nav"><a class="btn btn-ghost btn-sm" href="login.html">Log in</a><a class="btn btn-primary btn-sm" href="register.html">Create account</a></div>`;
      }
      header.innerHTML = `<a class="skip-link" href="#main">Skip to content</a>
        <header class="site-header"><div class="wrap">
          <a class="brand" href="${user ? (user.role === 'admin' ? 'admin.html' : 'dashboard.html') : 'index.html'}">${BRAND_MARK}Tudie</a>
          ${nav}${right}
        </div></header>`;
      const btn = $('#avatarBtn');
      if (btn) {
        const panel = $('#accountPanel');
        const close = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
        btn.addEventListener('click', (e) => { e.stopPropagation(); panel.hidden = !panel.hidden; btn.setAttribute('aria-expanded', String(!panel.hidden)); });
        document.addEventListener('click', (e) => { if (!panel.contains(e.target)) close(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); } });
      }
    }
    if (footer) {
      footer.innerHTML = `<footer class="site-footer"><div class="wrap">
        <p><strong>Tudie gives information, not a diagnosis.</strong> It is an educational prototype, not a medical device. If you think you need urgent help, contact emergency services now.</p>
        <p class="small" id="modeNote"></p></div></footer>`;
    }
  }

  /** Footer line saying whether the site is in demo mode or connected to the API. */
  function renderModeNote(mode) {
    const n = $('#modeNote');
    if (n) n.innerHTML = mode === 'demo' ? 'Demo mode: data is stored in this browser only. <button class="link-btn" id="resetDemo" type="button">Reset demo data</button>' : 'Connected to the Tudie API.';
  }
  function onLogout(handler) { const b = $('#logoutBtn'); if (b) b.addEventListener('click', handler); }
  function onResetDemo(handler) { const b = $('#resetDemo'); if (b) b.addEventListener('click', handler); }

  // ---------- toast ----------
  function toast(message, type) {
    let area = $('.toast-area');
    if (!area) { area = document.createElement('div'); area.className = 'toast-area'; area.setAttribute('role', 'status'); area.setAttribute('aria-live', 'polite'); document.body.appendChild(area); }
    const t = document.createElement('div');
    t.className = 'toast' + (type === 'error' ? ' error' : '');
    t.textContent = message;
    area.appendChild(t);
    setTimeout(() => t.remove(), 4200);
  }

  // ---------- form errors (NFR-10: messages tied to fields) ----------
  function clearErrors(form) {
    $$('.field-error', form).forEach((e) => e.remove());
    $$('[aria-invalid]', form).forEach((e) => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
    const alert = $('.form-alert', form); if (alert) alert.remove();
  }
  function showErrors(form, errors, summary) {
    clearErrors(form);
    let first = null;
    (errors || []).forEach((er, i) => {
      const input = form.querySelector(`[name="${CSS.escape(er.field)}"]`) || form.querySelector(`[data-field="${CSS.escape(er.field)}"]`);
      if (!input) return;
      const holder = input.closest('.field, fieldset, .sym-row, .question') || input.parentElement;
      if (holder.querySelector(':scope > .field-error')) return;
      const id = 'err-' + er.field.replace(/\W/g, '-') + '-' + i;
      const msg = document.createElement('p');
      msg.className = 'field-error'; msg.id = id; msg.textContent = er.message;
      holder.appendChild(msg);
      const target = input.matches('input, select, textarea') ? input : input.querySelector('input, select, textarea');
      if (target) { target.setAttribute('aria-invalid', 'true'); target.setAttribute('aria-describedby', id); }
      if (!first) first = target || input;
    });
    const unmatched = (errors || []).filter((er) => !form.querySelector(`[name="${CSS.escape(er.field)}"], [data-field="${CSS.escape(er.field)}"]`));
    if (summary || unmatched.length) {
      const div = document.createElement('div');
      div.className = 'form-alert error'; div.setAttribute('role', 'alert');
      div.innerHTML = [summary, ...unmatched.map((u) => u.message)].filter(Boolean).map(esc).join('<br>');
      form.prepend(div);
      if (!first) first = div;
    }
    if (first) { first.focus && first.focus({ preventScroll: true }); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || 'Please wait…'; btn.setAttribute('aria-busy', 'true'); btn.disabled = true; }
    else { btn.textContent = btn.dataset.label || btn.textContent; btn.removeAttribute('aria-busy'); btn.disabled = false; }
  }

  function pageError(container, err) {
    container.innerHTML = `<div class="error-state panel"><h2>This page could not load</h2><p>${esc(err && err.message ? err.message : 'Something went wrong.')}</p><a class="btn btn-dark" href="">Try again</a></div>`;
  }

  const PAIN_WORDS = ['No pain', 'Barely noticeable', 'Mild', 'Uncomfortable', 'Distracting', 'Hard to ignore', 'Limits what I can do', 'Hard to concentrate', 'Intense', 'Severe', 'Worst imaginable'];
  function painScaleHtml(name, label) {
    return `<div class="pain-scale" role="radiogroup" aria-label="${esc(label)}" data-field="${esc(name)}">${PAIN_WORDS.map((w, i) =>
      `<label class="choice"><input type="radio" name="${esc(name)}" value="${i}" aria-label="${i} – ${w}"><span>${i}</span></label>`).join('')}</div>
      <div class="pain-ends"><span>No pain</span><span>Worst imaginable</span></div>`;
  }

  /** In-page confirmation (browser confirm() is blocked in some hosts). Resolves true/false. */
  function confirmDialog(message, confirmLabel, danger) {
    return new Promise((resolve) => {
      const d = document.createElement('dialog');
      d.innerHTML = `<form method="dialog"><h2 style="font-size:1.25rem">Are you sure?</h2><p>${esc(message)}</p>
        <div class="dialog-actions"><button class="btn btn-ghost" value="no">Cancel</button><button class="btn ${danger ? 'btn-danger' : 'btn-dark'}" value="yes">${esc(confirmLabel || 'Confirm')}</button></div></form>`;
      document.body.appendChild(d);
      d.addEventListener('close', () => { resolve(d.returnValue === 'yes'); d.remove(); });
      d.showModal();
      d.querySelector('[value=no]').focus();
    });
  }

  /** The coloured row of 11 squares behind the login and sign-up banners. */
  const SCALE_COLOURS = ['#2e8b6e', '#3f9466', '#5f9a55', '#869b3f', '#a69228', '#b9821b', '#c26f17', '#c85c16', '#c84a19', '#bf361c', '#b42318'];
  function renderScaleMotif() { const m = $('.scale-motif'); if (m) m.innerHTML = SCALE_COLOURS.map((c) => `<i style="background:${c}"></i>`).join(''); }

  /** Reads a form's named fields into a plain object (trims nothing). */
  function formValues(form) {
    const out = {};
    [...form.elements].forEach((el) => {
      if (!el.name || el.disabled) return;
      if (el.type === 'checkbox') out[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
      else out[el.name] = el.value;
    });
    return out;
  }

  /** Calls handler(values) when the form is submitted (the page does not reload). */
  function onFormSubmit(form, handler) {
    form.addEventListener('submit', (e) => { e.preventDefault(); clearErrors(form); handler(formValues(form)); });
  }

  /**
   * Accessible tabs: every [role="tab"] on the page, arrow keys move between them.
   * onSelect(panelId) is called whenever a tab is shown.
   */
  function setupTabs(onSelect) {
    const tabs = $$('[role="tab"]');
    function select(tab, focus = true) {
      tabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = !on; });
      if (focus) tab.focus();
      if (onSelect) onSelect(tab.getAttribute('aria-controls'), tab.id);
    }
    tabs.forEach((t) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const i = tabs.indexOf(t);
        if (e.key === 'ArrowRight') select(tabs[(i + 1) % tabs.length]);
        if (e.key === 'ArrowLeft') select(tabs[(i - 1 + tabs.length) % tabs.length]);
      });
    });
    return {
      /** Shows the tab with this id (e.g. 'tab-password'), or the first tab. */
      select: (id, focus = false) => select(tabs.find((t) => t.id === id) || tabs[0], focus),
      /** Removes a tab and its panel. */
      remove: (id) => {
        const i = tabs.findIndex((t) => t.id === id);
        if (i < 0) return;
        $('#' + tabs[i].getAttribute('aria-controls')).remove();
        tabs[i].remove();
        tabs.splice(i, 1);
      },
      ids: () => tabs.map((t) => t.id),
    };
  }

  window.Views = window.Views || {};
  window.Views.common = {
    esc, $, $$, fmtDate, fmtDateTime, score100, urgencyChip, statusChip, URGENCY_SHORT, categoryIcon, infoNotice, BRAND_MARK,
    PAIN_WORDS, painScaleHtml, renderShell, renderModeNote, onLogout, onResetDemo, applyTextSize, renderScaleMotif,
    toast, clearErrors, showErrors, busy, pageError, confirmDialog, formValues, onFormSubmit, setupTabs,
  };
})();
