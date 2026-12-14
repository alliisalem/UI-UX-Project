/** LANDING VIEW: the four supported problems and the example pain scale. */
(function () {
  'use strict';
  const C = window.Views.common;

  function renderCategories(categories) {
    C.$('#covers').innerHTML = categories.map((c) =>
      `<div class="cover">${C.categoryIcon(c.key)}<h3>${C.esc(c.label)}</h3><p>${C.esc(c.hint)}</p></div>`).join('');
  }

  function renderPainExample(start) {
    C.$('#heroScale').outerHTML = C.painScaleHtml('heroPain', 'Example pain scale').replace('class="pain-scale"', 'class="pain-scale" id="heroScale"');
    const show = (n) => { C.$('#heroReadout').textContent = `${n} — ${C.PAIN_WORDS[n]}`; };
    C.$('#heroScale').addEventListener('change', (e) => show(e.target.value));
    C.$(`#heroScale input[value="${start}"]`).checked = true;
    show(start);
  }

  window.Views.index = { renderCategories, renderPainExample };
})();
