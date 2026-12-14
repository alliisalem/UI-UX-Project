/**
 * DASHBOARD VIEW: draws the patient dashboard from the data the controller
 * prepares (vm). Layout follows the dashboard wireframe in the SRS.
 */
(function () {
  'use strict';
  const C = window.Views.common;
  const { $, $$, esc } = C;

  function render(vm) {
    const root = $('#dash');
    root.innerHTML = `
    <div class="page-head">
      <div><h1>${C.esc(vm.greeting)}, ${C.esc(vm.firstName)}</h1>
      <p>${vm.checkCount ? `You have ${vm.checkCount} saved check${vm.checkCount === 1 ? '' : 's'}.` : 'Start your first check whenever something hurts or feels wrong.'}</p></div>
      <a class="btn btn-primary" href="assessment.html">Start a new check</a>
    </div>

    <div class="dash-top">
      <section class="panel" aria-labelledby="trendTitle">
        <div class="panel-head"><h2 id="trendTitle" style="font-size:1.15rem">Pain across your checks</h2><span class="muted small">${vm.checkCount ? 'Last ' + Math.min(vm.checkCount, 8) : ''}</span></div>
        <div id="trend"></div>
      </section>

      <section class="panel" aria-labelledby="painTitle">
        <h2 id="painTitle" style="font-size:1.15rem">How much does it hurt right now?</h2>
        <p class="muted small">Pick a number and we'll carry it into your next check.</p>
        ${C.painScaleHtml('quickPain', 'Pain right now, 0 to 10')}
        <p class="pain-readout" id="quickReadout" aria-live="polite"></p>
      </section>

      <section class="panel panel-night" aria-labelledby="latestTitle">
        <h2 id="latestTitle" style="font-size:1.15rem">Latest result</h2>
        <div id="latest"></div>
      </section>
    </div>

    <div class="dash-bottom">
      <section class="panel" aria-labelledby="startTitle">
        <form id="startForm">
          <label for="startText" id="startTitle" style="font-family:var(--font-display);font-weight:650;font-size:1.15rem;display:block;margin-bottom:.35rem">What's bothering you?</label>
          <p class="muted small">A sentence is enough. You can add details in the next step.</p>
          <textarea id="startText" name="description" maxlength="500" placeholder="For example: I rolled my ankle playing football yesterday."></textarea>
          <button class="btn btn-dark btn-block" style="margin-top:1rem" type="submit">Start a new check</button>
        </form>
      </section>

      <section aria-labelledby="recentTitle">
        <div class="carousel-head">
          <h2 id="recentTitle">Recent checks</h2>
          <div class="carousel-nav">
            <button class="icon-btn" id="prevBtn" aria-label="Previous checks"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M15 18l-6-6 6-6"/></svg></button>
            <button class="icon-btn" id="nextBtn" aria-label="Next checks"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg></button>
          </div>
        </div>
        <div class="carousel" id="carousel" tabindex="0" aria-label="Recent checks, scrollable"></div>
      </section>

      <aside class="panel panel-night help-card" aria-labelledby="helpTitle">
        <span class="q-badge" aria-hidden="true">?</span>
        <h2 id="helpTitle" style="font-size:1.1rem">Need help now?</h2>
        <p class="small muted">Don't use Tudie — get urgent care straight away if you have:</p>
        <ul>
          <li>Trouble breathing or chest pain</li>
          <li>Sudden weakness on one side</li>
          <li>A limb that looks deformed</li>
          <li>Confusion or fainting</li>
        </ul>
        <div id="emergencyLine"></div>
      </aside>
    </div>`;

    renderEmergency(vm.emergency);
    renderTrend(vm.trend);
    renderLatest(vm.latest);
    renderRecent(vm.recent);
  }

  function renderEmergency(em) {
    $('#emergencyLine').innerHTML = em.ambulance
      ? `<a class="btn btn-light btn-block" href="tel:${em.ambulance}">Call ${em.ambulance}</a><p class="small muted" style="margin:.5rem 0 0;text-align:center">Ambulance, ${esc(em.label)}. <a href="settings.html" style="color:#c9c3ff">Change country</a></p>`
      : `<p class="small">Call your local emergency number. <a href="settings.html" style="color:#c9c3ff">Set your country</a> to show it here.</p>`;
  }

  /** Line chart of pain levels, oldest to newest. pts: [{ pain, date, categoryShort }] */
  function renderTrend(pts) {
    const trend = $('#trend');
    if (pts.length < 2) {
      trend.innerHTML = `<div class="empty" style="padding:1.5rem .5rem"><p style="margin:0 auto">Your pain levels will show here after two or more checks.</p></div>`;
      return;
    }
    const W = 360, H = 150, pad = { l: 22, r: 10, t: 12, b: 24 };
    const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (pts.length - 1);
    const y = (v) => pad.t + (1 - v / 10) * (H - pad.t - pad.b);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.pain).toFixed(1)}`).join(' ');
    const area = `${d} L${x(pts.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
    trend.innerHTML = `<div class="trend-wrap">
      <svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart of pain level for your last ${pts.length} checks, from ${pts[0].pain} to ${pts.at(-1).pain}">
        <defs><linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b4bdb" stop-opacity=".18"/><stop offset="1" stop-color="#5b4bdb" stop-opacity="0"/></linearGradient></defs>
        ${[0, 5, 10].map((v) => `<line class="grid-line" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="0" y="${y(v) + 4}">${v}</text>`).join('')}
        <path class="area" d="${area}"/><path class="line" d="${d}"/>
        ${pts.map((p, i) => `<circle class="pt" r="5" cx="${x(i)}" cy="${y(p.pain)}" tabindex="0" data-i="${i}" aria-label="${esc(C.fmtDate(p.date))}: pain ${p.pain}"/>`).join('')}
        <text x="${pad.l}" y="${H - 4}">${esc(C.fmtDate(pts[0].date, { day: 'numeric', month: 'short' }))}</text>
        <text x="${W - pad.r}" y="${H - 4}" text-anchor="end">${esc(C.fmtDate(pts.at(-1).date, { day: 'numeric', month: 'short' }))}</text>
      </svg><div class="trend-tip" hidden></div></div>`;
    const tip = $('.trend-tip', trend);
    const svg = $('svg', trend);
    const show = (c) => {
      const p = pts[c.dataset.i];
      const r = svg.getBoundingClientRect();
      tip.textContent = `Pain ${p.pain}, ${p.categoryShort.toLowerCase()}`;
      tip.style.left = (c.cx.baseVal.value / W) * r.width + 'px';
      tip.style.top = (c.cy.baseVal.value / H) * r.height + 'px';
      tip.hidden = false;
    };
    $$('.pt', trend).forEach((c) => {
      ['mouseenter', 'focus'].forEach((ev) => c.addEventListener(ev, () => show(c)));
      ['mouseleave', 'blur'].forEach((ev) => c.addEventListener(ev, () => { tip.hidden = true; }));
    });
  }

  /** The dark "Latest result" card. */
  function renderLatest(latest) {
    const L = $('#latest');
    const link = (text) => `<a href="result.html?id=${encodeURIComponent(latest.id)}" style="color:#c9c3ff">${text}</a>`;
    if (!latest) {
      L.innerHTML = `<p class="muted">No checks yet. Your most recent result will appear here.</p>`;
    } else if (latest.score != null) {
      const s = C.score100(latest.score);
      L.innerHTML = `<div class="latest">
        <div class="score-ring" style="--val:${s}" role="img" aria-label="Model score ${s} out of 100"><b>${s}</b></div>
        <div><span class="muted small">${esc(C.fmtDate(latest.date))}</span>
        <h3>${esc(latest.title)}</h3>${link('View result')}</div></div>
        <p class="small muted" style="margin:1rem 0 0">Model score out of 100 — how closely your answers matched. It is not a probability.</p>`;
    } else {
      L.innerHTML = `<p style="margin-bottom:.4rem">${C.statusChip(latest.status, latest.safetyLevel)}</p>
        <h3 style="color:#fff">${esc(latest.title)}</h3>
        <p class="muted small">${esc(C.fmtDate(latest.date))}</p>${link('View details')}`;
    }
  }

  /** "Recent checks" carousel with previous / next buttons. */
  function renderRecent(cards) {
    const car = $('#carousel');
    if (!cards.length) {
      car.style.display = 'block';
      car.innerHTML = `<div class="panel empty"><h3>No checks yet</h3><p style="margin:0 auto 1rem">When something hurts or feels wrong, a check takes about three minutes.</p><a class="btn btn-primary" href="assessment.html">Start your first check</a></div>`;
      $('.carousel-nav').hidden = true;
      return;
    }
    car.innerHTML = cards.map((c) => `<a class="check-card" href="result.html?id=${encodeURIComponent(c.id)}">
        <div style="display:flex;gap:.75rem;align-items:center">${C.categoryIcon(c.category)}
          <div><h3>${esc(c.title)}</h3><span class="muted small">${esc(c.categoryShort)}, pain ${c.pain ?? '–'}/10</span></div></div>
        ${c.score != null ? `<div><div class="meta"><span>Model score</span><span>${C.score100(c.score)}</span></div><div class="meter" style="margin-top:.35rem"><i style="width:${C.score100(c.score)}%"></i></div></div>`
          : `<p class="small muted" style="margin:0">${c.status === 'urgent' ? 'No prediction — warning signs were found.' : 'No result was produced.'}</p>`}
        <div class="meta"><span>${esc(C.fmtDate(c.date))}</span>${c.urgency ? C.urgencyChip(c.urgency) : C.statusChip(c.status, c.safetyLevel)}</div>
      </a>`).join('');
    const step = () => car.clientWidth / 2 + 8;
    const sync = () => { $('#prevBtn').disabled = car.scrollLeft < 5; $('#nextBtn').disabled = car.scrollLeft + car.clientWidth >= car.scrollWidth - 5; };
    $('#prevBtn').addEventListener('click', () => car.scrollBy({ left: -step(), behavior: 'smooth' }));
    $('#nextBtn').addEventListener('click', () => car.scrollBy({ left: step(), behavior: 'smooth' }));
    car.addEventListener('scroll', sync, { passive: true });
    sync();
  }

  /** handler(painNumber) when the patient picks a number on the quick pain scale. */
  function onQuickPain(handler) {
    $$('input[name="quickPain"]').forEach((r) => r.addEventListener('change', () => {
      $('#quickReadout').innerHTML = `${r.value} — ${C.PAIN_WORDS[r.value]}. <a href="assessment.html">Start a check with this</a>`;
      handler(Number(r.value));
    }));
  }

  /** handler(description) when the patient presses "Start a new check". */
  function onStart(handler) {
    $('#startForm').addEventListener('submit', (e) => { e.preventDefault(); handler($('#startText').value.trim()); });
  }

  window.Views.dashboard = { render, onQuickPain, onStart, showError: (e) => C.pageError($('#dash'), e), toast: C.toast };
})();
