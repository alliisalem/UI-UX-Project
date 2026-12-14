/**
 * ASSESSMENT VIEW: draws the 5-step questionnaire (FR-05), the progress bar,
 * the "Working on it" screen and the no-result message.
 * It turns clicks into simple events for the controller, e.g.
 *   { type: 'symptom', code: 'swelling', selected: true }
 */
(function () {
  'use strict';
  const C = window.Views.common;
  const { $, $$, esc } = C;
  const card = () => $('#card');
  let handlers = {};

  /** handlers: { onAnswer(event), onNext(), onBack(), onGoto(step) } */
  const bind = (h) => { handlers = h; };

  function renderProgress(steps, current) {
    $('#progress').innerHTML = steps.map((s, i) => `<li class="${i < current ? 'done' : i === current ? 'current' : ''}"${i === current ? ' aria-current="step"' : ''}>${s}<span class="sr-only">${i < current ? ' (done)' : ''}</span></li>`).join('');
  }

  const choices = (name, value, opts) => `<div class="choices">${opts.map((o) => `<label class="choice"><input type="radio" name="${name}" value="${esc(o.value)}"${String(value) === String(o.value) ? ' checked' : ''}><span>${esc(o.label)}</span></label>`).join('')}</div>`;
  const painText = (n) => `${n} — ${C.PAIN_WORDS[n]}`;

  // ---------------------------------------------------------------- the five steps
  const STEPS = [
    // 0 — main problem: { categories:[{key,label,hint}], category, bodyAreas|null, bodyArea, description, maxDescription }
    (d) => `<h1 tabindex="-1">What's the main problem?</h1>
      <p class="step-lede">Choose the closest match. Tudie currently supports these four kinds of problem.</p>
      <fieldset data-field="category"><legend class="sr-only">Main problem</legend>
        <div class="cat-options">${d.categories.map((c) => `
          <div class="cat-option"><input type="radio" id="cat-${c.key}" name="category" value="${c.key}"${d.category === c.key ? ' checked' : ''}>
          <label for="cat-${c.key}">${C.categoryIcon(c.key)}<span><strong>${esc(c.label)}</strong><span class="muted">${esc(c.hint)}</span></span></label></div>`).join('')}
        </div></fieldset>
      ${d.bodyAreas ? `<fieldset data-field="body_area"><legend>Where is the injury?</legend>${choices('body_area', d.bodyArea, d.bodyAreas)}</fieldset>` : ''}
      <div class="field"><label for="description">Describe it in your own words <span class="muted">(optional)</span></label>
        <textarea id="description" name="description" maxlength="${d.maxDescription}" aria-describedby="descCount">${esc(d.description)}</textarea>
        <p class="hint" id="descCount" style="margin-top:.35rem">${d.description.length} / ${d.maxDescription}</p></div>
      <p class="small muted">Something else, like chest pain or a rash? Tudie can't assess that yet — please contact a pharmacist or doctor.</p>`,

    // 1 — symptoms: { symptoms:[{code,name,description,selected,severity}], severities:[{value,label}] }
    (d) => `<h1 tabindex="-1">Which of these do you have?</h1>
      <p class="step-lede">Tick everything that applies, then say how bad each one is.</p>
      <div class="sym-list" data-field="symptoms">${d.symptoms.map((s) => `<div class="sym-row${s.selected ? ' on' : ''}" data-field="symptoms.${s.code}">
          <label><input type="checkbox" name="sym" value="${s.code}"${s.selected ? ' checked' : ''}><span>${esc(s.name)}<span class="desc">${esc(s.description)}</span></span></label>
          <fieldset class="sev"${s.selected ? '' : ' hidden'}><legend>How bad is it?</legend>${choices('sev_' + s.code, s.severity, d.severities)}</fieldset>
        </div>`).join('')}</div>`,

    // 2 — details: { questions:[{id,text,options,value}], durations:[{value,label}], duration, pain }
    (d) => `<h1 tabindex="-1">A bit more detail</h1>
      <p class="step-lede">These questions depend on what you've told us so far.</p>
      ${d.questions.map((q) => `<fieldset class="question" data-field="followups.${q.id}"><legend>${esc(q.text)}</legend>${choices('fu_' + q.id, q.value, q.options)}</fieldset>`).join('')}
      <fieldset class="question" data-field="duration"><legend>How long have you had this?</legend>${choices('duration', d.duration, d.durations)}</fieldset>
      <fieldset class="question" data-field="pain_level"><legend>How much does it hurt right now?</legend>
        <p class="hint muted small" style="margin-top:-.3rem">0 means no pain. 10 is the worst pain you can imagine.</p>
        ${C.painScaleHtml('pain_level', 'Pain level from 0 to 10')}
        <p class="pain-readout" id="painReadout" aria-live="polite">${d.pain != null ? painText(d.pain) : ''}</p>
      </fieldset>`,

    // 3 — warning signs: { warnings:[{code,name,description,value:'yes'|'no'|''}] }
    (d) => `<h1 tabindex="-1">Safety questions</h1>
      <p class="step-lede">These check for signs that need urgent care. Please answer every one honestly — if any apply, Tudie will tell you where to get help instead of making a prediction.</p>
      ${d.warnings.map((w) => `<fieldset class="question warn-q" data-field="warnings.${w.code}"><legend><span>${esc(w.name)}<span class="desc">${esc(w.description)}</span></span></legend>
        ${choices('w_' + w.code, w.value, [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }])}</fieldset>`).join('')}`,

    // 4 — review: { problem, bodyArea, description, symptoms:[{name,severity}], details:[{question,answer}], duration, pain, warnings:[name] }
    (d) => {
      const row = (label, value, to) => `<div><dt>${label}</dt><dd>${value}</dd><button type="button" class="link-btn" data-goto="${to}">Change<span class="sr-only"> ${label}</span></button></div>`;
      return `<h1 tabindex="-1">Check your answers</h1>
        <p class="step-lede">Make sure everything is right, then submit.</p>
        <dl class="review-list">
          ${row('Main problem', esc(d.problem) + (d.bodyArea ? ' — ' + esc(d.bodyArea) : '') + (d.description ? `<br><span class="muted">“${esc(d.description)}”</span>` : ''), 0)}
          ${row('Symptoms', d.symptoms.map((s) => `${esc(s.name)} <span class="muted">(${s.severity})</span>`).join('<br>'), 1)}
          ${row('Details', d.details.map((x) => `${esc(x.question)} <strong>${esc(x.answer)}</strong>`).join('<br>') || '<span class="muted">None</span>', 2)}
          ${row('How long', esc(d.duration), 2)}
          ${row('Pain', `${d.pain} out of 10 — ${C.PAIN_WORDS[d.pain]}`, 2)}
          ${row('Warning signs', d.warnings.length ? d.warnings.map(esc).join('<br>') : 'None reported', 3)}
        </dl>
        <div style="margin-top:1.5rem">${C.infoNotice('Your result is information to help you decide what to do next. It is not a diagnosis and must not delay urgent care.')}</div>`;
    },
  ];

  /** Draws one step. focusSelector keeps focus on the answer just clicked after a redraw. */
  function renderStep(step, data, focusSelector) {
    const last = step === STEPS.length - 1;
    card().innerHTML = `<form id="stepForm" novalidate>${STEPS[step](data)}
      <div class="q-actions">
        ${step > 0 ? '<button type="button" class="btn btn-ghost" id="backBtn">Back</button>' : '<a class="btn btn-ghost" href="dashboard.html">Cancel</a>'}
        <button type="submit" class="btn ${last ? 'btn-primary' : 'btn-dark'}">${last ? 'Submit my answers' : 'Continue'}</button>
      </div></form>`;
    const form = $('#stepForm');
    form.addEventListener('submit', (e) => { e.preventDefault(); handlers.onNext(); });
    form.addEventListener('change', onChange);
    form.addEventListener('input', onInput);
    const back = $('#backBtn'); if (back) back.addEventListener('click', () => handlers.onBack());
    $$('[data-goto]', form).forEach((b) => b.addEventListener('click', () => handlers.onGoto(Number(b.dataset.goto))));
    if (step === 2 && data.pain != null) { const r = form.querySelector(`input[name="pain_level"][value="${data.pain}"]`); if (r) r.checked = true; }
    if (focusSelector) { const el = form.querySelector(focusSelector); if (el) el.focus(); }
    else { $('h1', card()).focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  }

  /** CSS selector for the answer that was just clicked (used to keep focus after a redraw). */
  const selectorFor = (name, value) => `input[name="${CSS.escape(name)}"][value="${CSS.escape(value)}"]`;

  // ---------------------------------------------------------------- input → events
  function onInput(e) {
    if (e.target.name !== 'description') return;
    $('#descCount').textContent = `${e.target.value.length} / ${e.target.maxLength}`;
    handlers.onAnswer({ type: 'description', value: e.target.value });
  }

  function onChange(e) {
    const t = e.target; const n = t.name; const focus = selectorFor(n, t.value);
    if (n === 'category') handlers.onAnswer({ type: 'category', value: t.value, focus });
    else if (n === 'body_area') handlers.onAnswer({ type: 'bodyArea', value: t.value });
    else if (n === 'sym') {
      const row = t.closest('.sym-row');
      row.classList.toggle('on', t.checked);
      $('.sev', row).hidden = !t.checked;
      if (t.checked) { const f = $('.sev input', row); if (f && !$('.sev input:checked', row)) f.focus(); }
      handlers.onAnswer({ type: 'symptom', code: t.value, selected: t.checked });
    } else if (n.startsWith('sev_')) handlers.onAnswer({ type: 'severity', code: n.slice(4), value: t.value });
    else if (n.startsWith('fu_')) handlers.onAnswer({ type: 'followup', id: n.slice(3), value: t.value, focus });
    else if (n === 'duration') handlers.onAnswer({ type: 'duration', value: t.value });
    else if (n === 'pain_level') { $('#painReadout').textContent = painText(t.value); handlers.onAnswer({ type: 'pain', value: Number(t.value) }); }
    else if (n.startsWith('w_')) handlers.onAnswer({ type: 'warning', code: n.slice(2), value: t.value === 'yes', focus });
  }

  // ---------------------------------------------------------------- after "Submit"
  /** The "Working on it" list. Returns controls to tick stages off. */
  function showProcessing(stages) {
    card().innerHTML = `<h1 tabindex="-1">Working on it</h1><p class="step-lede" style="margin-bottom:0">This usually takes a few seconds.</p>
      <ol class="processing" aria-live="polite">${stages.map((s) => `<li><span class="dot" aria-hidden="true"></span>${esc(s)}</li>`).join('')}</ol>`;
    $('h1', card()).focus();
    const items = $$('.processing li', card());
    return {
      /** Marks stage i as 'active', 'done' or 'stop', and every earlier stage as done. */
      mark(i, state) { items.forEach((li, k) => { if (k < i) li.className = 'done'; }); if (items[i]) items[i].className = state; },
      addNote(i, text) { if (items[i]) items[i].insertAdjacentHTML('beforeend', ` ${esc(text)}`); },
      markSkipped(i) { if (items[i]) items[i].insertAdjacentHTML('beforeend', ' <span class="muted">(skipped)</span>'); },
    };
  }

  function showFailure(message, answersSaved) {
    card().innerHTML = `<h1 tabindex="-1">No result this time</h1>
      <div class="form-alert error" role="alert">${esc(message)}</div>
      <p>${answersSaved ? 'Your answers were saved, but Tudie will not guess a result without the prediction model.' : ''} If you are worried about your symptoms, contact a pharmacist or doctor.</p>
      <div class="q-actions"><a class="btn btn-ghost" href="history.html">Go to history</a><a class="btn btn-dark" href="assessment.html">Start a new check</a></div>`;
    $('h1', card()).focus();
  }

  window.Views.assessment = {
    bind, renderProgress, renderStep, showProcessing, showFailure,
    showErrors: (errors, summary) => C.showErrors($('#stepForm'), errors, summary),
    showLoadError: (e) => C.pageError(card(), e),
    toast: C.toast,
  };
})();
