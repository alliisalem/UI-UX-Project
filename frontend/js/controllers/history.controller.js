/** HISTORY CONTROLLER (FR-10): loads the patient's own checks and filters them. */
(async function () {
  'use strict';
  const View = window.Views.history;
  const Api = window.TudieApi;
  const CAT = window.TudieCatalogue;

  await window.App.startPage({ role: 'patient', active: 'history' });
  View.renderFilters(Object.entries(CAT.categories).map(([key, c]) => ({ key, label: c.label })));

  let all;
  try { all = await Api.listAssessments(); } catch (e) { return View.showError(e); }

  const toRow = (a) => {
    const label = (CAT.categories[a.complaint_category] || {}).label;
    return {
      id: a.assessment_id, category: a.complaint_category, date: a.submitted_at, pain: a.pain_level,
      title: a.result ? a.result.predicted_label : a.status === 'urgent' ? 'Urgent care advised' : label,
      complaint: a.main_complaint || label,
      score: a.result ? a.result.model_score : null, urgency: a.result ? a.result.urgency_level : null,
      status: a.status, safetyLevel: a.safety_level,
    };
  };
  const show = ({ category, status }) => View.renderList(
    all.filter((a) => (!category || a.complaint_category === category) && (!status || a.status === status)).map(toRow),
    all.length,
  );

  View.onFilter(show);
  show({ category: '', status: '' });
})();
