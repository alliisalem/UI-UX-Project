/**
 * RESULT VIEW (FR-09): draws one of three screens:
 *   urgent  warning signs were found, so no prediction was made (FR-07)
 *   failed  no result could be produced (NFR-07)
 *   result  the model's result with score, uncertainty and advice
 */
(function () {
  'use strict';
  const C = window.Views.common;
  const { esc } = C;
  const root = () => C.$('#result');

  function showMessage(title, text) {
    root().innerHTML = `<div class="error-state panel"><h2>${esc(title)}</h2><p>${esc(text)}</p><a class="btn btn-dark" href="history.html">Go to history</a></div>`;
  }

  /** "What you told us" panel. auditLine is an extra line at the bottom (optional). */
  function answersPanel(a, auditLine) {
    const symptoms = a.symptoms.map((s) => `${esc(s.name)}${s.severity ? ` <span class="muted">(${s.severity})</span>` : ''}`).join(', ');
    return `<section class="panel" style="margin-top:1.25rem" aria-labelledby="ansTitle">
      <h2 id="ansTitle" style="font-size:1.15rem">What you told us</h2>
      <dl class="review-list">
        <div><dt>Main problem</dt><dd>${esc(a.mainComplaint)}</dd></div>
        <div><dt>Symptoms and details</dt><dd>${symptoms || '—'}</dd></div>
        <div><dt>How long</dt><dd>${esc(a.durationLabel || '—')}</dd></div>
        <div><dt>Pain</dt><dd>${a.pain ?? '—'} out of 10</dd></div>
      </dl>
      <p class="audit">Submitted ${esc(C.fmtDateTime(a.submittedAt))}. Assessment reference <code>${esc(a.ref)}</code>.</p>
      ${auditLine ? `<p class="audit">${auditLine}</p>` : ''}
    </section>`;
  }

  function renderUrgent(vm) {
    const u = vm.urgent, em = vm.emergency;
    document.title = 'Get help now – Tudie';
    root().innerHTML = `
      <div class="urgent-panel ${esc(u.level)}" role="alert">
        <h1>${esc(u.title)}</h1>
        <p>${esc(u.action)}</p>
        <div class="numbers">
          ${em.ambulance ? `<p>Ambulance in ${esc(em.label)}</p><strong><a href="tel:${em.ambulance}" style="color:#fff">${em.ambulance}</a></strong>` : '<p>Call your local emergency number.</p>'}
          <p style="margin-top:.6rem;opacity:.9">Elsewhere, call your local emergency number. <a href="settings.html" style="color:#fff">Change country</a></p>
        </div>
      </div>
      <section class="panel" style="margin-top:1.25rem">
        <h2 style="font-size:1.2rem">Why Tudie is telling you this</h2>
        <p>You reported ${u.reasons.length === 1 ? 'a warning sign' : 'warning signs'} that should be checked by a medical professional rather than an app:</p>
        <ul class="advice-list">${u.reasons.map((r) => `<li><strong>${esc(r)}</strong></li>`).join('')}</ul>
        <p class="muted" style="margin-top:1rem">Because of this, Tudie did not run a prediction. Please don't wait to see if it gets better.</p>
      </section>
      ${answersPanel(vm.answers)}
      <div style="display:flex;gap:.75rem;flex-wrap:wrap;margin-top:1.5rem"><a class="btn btn-ghost" href="history.html">Back to history</a></div>`;
  }

  function renderFailed(vm) {
    const em = vm.emergency;
    root().innerHTML = `<div class="panel"><p class="kicker muted">${esc(vm.categoryLabel)}</p>
      <h1>No result was produced</h1>
      <p>Your answers were saved, but the prediction model was unavailable when you submitted, so Tudie did not generate a result. It will never show a guessed result.</p>
      <p>If you are worried, contact a pharmacist or doctor. If you think it is an emergency, call ${em.ambulance ? `<strong>${em.ambulance}</strong>` : 'your local emergency number'}.</p>
      <a class="btn btn-dark" href="assessment.html">Start a new check</a></div>${answersPanel(vm.answers)}`;
  }

  function renderResult(vm) {
    const r = vm.result, em = vm.emergency;
    const s = C.score100(r.score);
    const bandWord = { clear: 'Clear match', moderate: 'Moderate match', low: 'Weak match' }[r.band] || '';
    document.title = `${r.label} – Tudie`;
    root().innerHTML = `
      ${C.infoNotice('<strong>This is information, not a diagnosis.</strong> It shows which pattern your answers most resemble. The model can be wrong. Never use it as a reason to delay getting care.')}
      <section class="panel" style="margin-top:1.25rem">
        <div class="result-hero">
          <div>
            <p class="kicker">Your answers most resemble</p>
            <h1>${esc(r.label)}</h1>
            <p class="muted" style="font-size:1.08rem">${esc(r.summary)}</p>
            <p style="margin:0">${C.urgencyChip(r.urgency)}</p>
          </div>
          <div class="score-block">
            <div class="score-big" style="--val:${s}" role="img" aria-label="Model score ${s} out of 100"><b>${s}<small>model score</small></b></div>
            <p class="small muted" style="margin:0 auto;max-width:22ch">Out of 100. This is not a probability.</p>
          </div>
        </div>
      </section>

      <div class="result-grid">
        <section class="panel" aria-labelledby="uncTitle">
          <h2 id="uncTitle" style="font-size:1.15rem">How sure is the model? ${bandWord ? `<span class="chip plain" style="margin-left:.4rem;vertical-align:middle">${bandWord}</span>` : ''}</h2>
          <p>${esc(r.explanation)}</p>
          <p class="small muted">Other patterns the model compared:</p>
          ${r.alternatives.map((x) => `<div class="alt-row"><span>${esc(x.label)}</span><div class="meter"><i style="width:${C.score100(x.score)}%"></i></div><span>${C.score100(x.score)}</span></div>`).join('') || '<p class="muted">None.</p>'}
          <p class="small muted" style="margin-top:1rem">Scores show how closely your answers matched each pattern in the model's training data. Calibration has not been evaluated, so they are not probabilities.</p>
        </section>

        <section class="panel next-step ${esc(r.urgency)}" aria-labelledby="nextTitle">
          <h2 id="nextTitle" style="font-size:1.15rem">${esc(r.urgencyTitle)}</h2>
          <ul class="advice-list">${r.advice.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          ${r.seeDoctor.length ? `<h3 style="font-size:1rem;margin-top:1.25rem">See a doctor if</h3><ul class="advice-list">${r.seeDoctor.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          <p class="small" style="margin-top:1rem"><strong>Get urgent care straight away</strong> if you develop trouble breathing, chest pain, confusion, or your symptoms suddenly get much worse${em.ambulance ? ` — call ${em.ambulance}` : ''}.</p>
        </section>
      </div>
      ${answersPanel(vm.answers, `Result generated by ${esc(r.model.name)} v${esc(r.model.version)} (${esc(r.model.type)}) on ${esc(C.fmtDateTime(r.createdAt))}.`)}
      <div style="display:flex;gap:.75rem;flex-wrap:wrap;margin-top:1.5rem">
        <a class="btn btn-ghost" href="history.html">Back to history</a>
        <a class="btn btn-dark" href="assessment.html">Start another check</a>
      </div>`;
  }

  window.Views.result = { showMessage, renderUrgent, renderFailed, renderResult, showError: (e) => C.pageError(root(), e) };
})();
