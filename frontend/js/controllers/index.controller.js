/** LANDING CONTROLLER */
(async function () {
  'use strict';
  const View = window.Views.index;
  const CAT = window.TudieCatalogue;

  await window.App.startPublicPage({ redirectIfLoggedIn: true });
  View.renderCategories(Object.entries(CAT.categories).map(([key, c]) => ({ key, label: c.label, hint: c.hint })));
  View.renderPainExample(5);
})();
