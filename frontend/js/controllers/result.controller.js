/** RESULT CONTROLLER (FR-09): loads one check and picks which screen to show. */
(async function () {
  'use strict';
  const View = window.Views.result;
  const Api = window.TudieApi;
  const CAT = window.TudieCatalogue;
  const Prefs = window.TudiePreferences;

  await window.App.startPage({ role: 'patient', active: 'history' });

  const id = new URLSearchParams(location.search).get('id');
  if (!id) return View.showMessage('No check selected', 'Open a check from your history to see its result.');

  let data;
  try { data = await Api.getAssessment(id); } catch (e) {
    if (e.status === 404) return View.showMessage('Check not found', 'It may have been removed, or it belongs to a different account.');
    return View.showError(e);
  }
  const { assessment: a, symptoms, result, safety } = data;
  const categoryLabel = (CAT.categories[a.complaint_category] || {}).label || 'Check';

  const vm = {
    emergency: Prefs.emergency(),
    categoryLabel,
    answers: {
      mainComplaint: a.main_complaint || categoryLabel,
      symptoms: symptoms.filter((s) => !s.code.startsWith('wf_')).map((s) => ({ name: s.symptom_name, severity: s.severity })),
      durationLabel: (CAT.durations.find((d) => d.code === (symptoms[0] || {}).duration) || {}).label,
      pain: a.pain_level,
      submittedAt: a.submitted_at,
      ref: String(a.assessment_id).slice(0, 8),
    },
  };

  // Warning signs → urgent guidance, no prediction (FR-07)
  if (a.status === 'urgent' && safety && safety.triggered) {
    vm.urgent = { level: safety.level, title: safety.guidance.title, action: safety.guidance.action, reasons: safety.reasons };
    return View.renderUrgent(vm);
  }
  // No result → controlled message, never a guessed result (NFR-07)
  if (!result) return View.renderFailed(vm);

  const condition = CAT.conditions[result.predicted_condition] || {};
  const details = result.details || {};
  const uncertainty = details.uncertainty || {};
  vm.result = {
    label: result.predicted_label,
    summary: condition.summary || '',
    urgency: result.urgency_level,
    urgencyTitle: CAT.urgencyLevels[result.urgency_level] || 'Next steps',
    score: result.model_score,
    band: uncertainty.band,
    explanation: uncertainty.explanation || '',
    alternatives: details.alternatives || [],
    advice: result.advice,
    seeDoctor: condition.see_doctor || [],
    model: { name: result.model.model_name, version: result.model.version, type: result.model.model_type },
    createdAt: result.created_at,
  };
  View.renderResult(vm);
})();
