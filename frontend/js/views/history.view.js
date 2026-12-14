/** HISTORY VIEW: the list of past checks with two filters (FR-10). */
(function () {
  'use strict';
  const C = window.Views.common;
  const { $, esc } = C;

  /** categories: [{ key, label }] for the filter list */
  function renderFilters(categories) {
    $('#fCat').insertAdjacentHTML('beforeend', categories.map((c) => `<option value="${c.key}">${esc(c.label)}</option>`).join(''));
  }

  /** rows: [{ id, category, title, complaint, date, pain, score, urgency, status, safetyLevel }] */
  function renderList(rows, total) {
    const list = $('#list');
    $('#count').textContent = `${rows.length} of ${total} check${total === 1 ? '' : 's'}`;
    if (!total) {
      list.innerHTML = `<div class="panel empty"><h3>No checks yet</h3><p style="margin:0 auto 1rem">Your results will be saved here so you can see how things change over time.</p><a class="btn btn-primary" href="assessment.html">Start your first check</a></div>`;
      return;
    }
    if (!rows.length) { list.innerHTML = `<div class="panel empty"><p style="margin:0 auto">No checks match these filters.</p></div>`; return; }
    list.innerHTML = rows.map((r) => `<a class="history-item" href="result.html?id=${encodeURIComponent(r.id)}">
        ${C.categoryIcon(r.category)}
        <div><h3>${esc(r.title)}</h3><p>${esc(r.complaint)}</p><p>${esc(C.fmtDateTime(r.date))}, pain ${r.pain}/10</p></div>
        ${r.urgency ? C.urgencyChip(r.urgency) : C.statusChip(r.status, r.safetyLevel)}
        <div class="score">${r.score != null ? `${C.score100(r.score)}<small>model score</small>` : '<small>no score</small>'}</div>
      </a>`).join('');
  }

  /** handler({ category, status }) whenever a filter changes */
  function onFilter(handler) {
    const fire = () => handler({ category: $('#fCat').value, status: $('#fStatus').value });
    $('#fCat').addEventListener('change', fire);
    $('#fStatus').addEventListener('change', fire);
  }

  window.Views.history = { renderFilters, renderList, onFilter, showError: (e) => C.pageError($('#list'), e) };
})();
