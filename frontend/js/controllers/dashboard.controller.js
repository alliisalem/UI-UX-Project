/** DASHBOARD CONTROLLER: loads the patient's checks and gives the view what to show. */
(async function () {
  'use strict';
  const View = window.Views.dashboard;
  const Api = window.TudieApi;
  const CAT = window.TudieCatalogue;
  const Prefs = window.TudiePreferences;
  const Draft = window.TudieDraft;

  const user = await window.App.startPage({ role: 'patient', active: 'dashboard' });
  let checks;
  try { checks = await Api.listAssessments(); } catch (e) { return View.showError(e); }

  const category = (key) => CAT.categories[key] || { label: 'Check', short: '' };
  const titleOf = (c) => (c.result ? c.result.predicted_label : category(c.complaint_category).label);
  const card = (c) => ({
    id: c.assessment_id, date: c.submitted_at, status: c.status, safetyLevel: c.safety_level,
    title: titleOf(c), category: c.complaint_category, categoryShort: category(c.complaint_category).short, pain: c.pain_level,
    score: c.result ? c.result.model_score : null, urgency: c.result ? c.result.urgency_level : null,
  });
  const hour = new Date().getHours();

  View.render({
    firstName: user.full_name.split(' ')[0],
    greeting: hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening',
    checkCount: checks.length,
    emergency: Prefs.emergency(),
    trend: checks.filter((c) => c.pain_level != null).slice(0, 8).reverse()
      .map((c) => ({ pain: c.pain_level, date: c.submitted_at, categoryShort: category(c.complaint_category).short })),
    latest: checks.length ? card(checks[0]) : null,
    recent: checks.slice(0, 8).map(card),
  });

  // Carry the dashboard entries into the next check
  View.onQuickPain((pain) => Draft.save({ pain_level: pain }));
  View.onStart((description) => { Draft.save({ description }); location.href = 'assessment.html'; });

  if (new URLSearchParams(location.search).get('welcome')) View.toast('Account created. Welcome to Tudie.');
})();
