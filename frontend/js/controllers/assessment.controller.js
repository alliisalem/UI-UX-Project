/**
 * ASSESSMENT CONTROLLER: runs the questionnaire (FR-04 – FR-08).
 *   1. starts the assessment on the server (FR-04)
 *   2. moves between the 5 steps, checking each one before moving on (FR-06)
 *   3. submits; the server checks warning signs (FR-07) and asks the model (FR-08)
 *   4. opens the result page, or shows a clear message if no result was produced (NFR-07)
 */
(async function () {
  'use strict';
  const View = window.Views.assessment;
  const Api = window.TudieApi;
  const CAT = window.TudieCatalogue;
  const Q = window.TudieQuestionnaire;
  const V = window.TudieValidation;
  const Answers = window.TudieAnswers;
  const Draft = window.TudieDraft;

  await window.App.startPage({ role: 'patient', active: 'assessment' });

  // 1. FR-04: create the assessment record for this patient
  let assessmentId, activeCodes;
  try {
    const [started, symptoms] = await Promise.all([Api.startAssessment(), Api.listSymptoms()]);
    assessmentId = started.assessment_id;
    activeCodes = new Set(symptoms.map((s) => s.code));
  } catch (e) { return View.showLoadError(e); }

  const draft = Draft.take();
  const answers = Answers.create(draft);
  let step = 0;
  let unsaved = false;
  window.addEventListener('beforeunload', (e) => { if (unsaved) { e.preventDefault(); e.returnValue = ''; } });

  // ---------------------------------------------------------------- what each step shows
  const symptomName = (code) => (CAT.symptoms.find((s) => s.code === code) || {}).name;
  function stepData() {
    const a = answers.data();
    switch (step) {
      case 0: return {
        categories: Object.entries(CAT.categories).map(([key, c]) => ({ key, label: c.label, hint: c.hint })),
        category: a.category, bodyAreas: a.category === 'injury' ? Q.BODY_AREAS : null, bodyArea: a.body_area,
        description: a.description, maxDescription: V.MAX_DESCRIPTION,
      };
      case 1: return {
        symptoms: Q.symptomsFor(a.category).filter((s) => activeCodes.has(s.code)).map((s) => {
          const chosen = a.symptoms.find((x) => x.code === s.code);
          return { code: s.code, name: s.name, description: s.description, selected: !!chosen, severity: chosen && chosen.severity };
        }),
        severities: CAT.severities.map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) })),
      };
      case 2: return {
        questions: Q.followUpsFor(a.category, a).map((q) => ({ id: q.id, text: q.text, options: q.options, value: a.followups[q.id] })),
        durations: CAT.durations.map((d) => ({ value: d.code, label: d.label })),
        duration: a.duration, pain: a.pain_level,
      };
      case 3: return {
        warnings: Q.warningsFor(a.category, a).map((w) => ({
          code: w.code, name: w.name, description: w.description,
          value: a.warnings[w.code] === undefined ? '' : a.warnings[w.code] ? 'yes' : 'no',
        })),
      };
      default: return {
        problem: CAT.categories[a.category].label,
        bodyArea: a.body_area ? Q.BODY_AREAS.find((b) => b.value === a.body_area).label : null,
        description: a.description,
        symptoms: a.symptoms.map((s) => ({ name: symptomName(s.code), severity: s.severity })),
        details: Q.followUpsFor(a.category, a).map((q) => ({ question: q.text, answer: q.options.find((o) => o.value === a.followups[q.id]).label })),
        duration: CAT.durations.find((d) => d.code === a.duration).label,
        pain: a.pain_level,
        warnings: Q.warningsFor(a.category, a).filter((w) => a.warnings[w.code]).map((w) => w.name),
      };
    }
  }

  function show(focusSelector) {
    View.renderProgress(Answers.STEPS, step);
    View.renderStep(step, stepData(), focusSelector);
  }

  // ---------------------------------------------------------------- 2. answering and moving between steps
  View.bind({
    onAnswer(ev) {
      unsaved = true;
      switch (ev.type) {
        case 'category': if (answers.setCategory(ev.value)) show(ev.focus); break; // new problem → new questions
        case 'bodyArea': answers.setBodyArea(ev.value); break;
        case 'description': answers.setDescription(ev.value); break;
        case 'symptom': answers.setSymptom(ev.code, ev.selected); break;
        case 'severity': answers.setSeverity(ev.code, ev.value); break;
        case 'followup': answers.setFollowup(ev.id, ev.value); show(ev.focus); break;  // may add a question
        case 'duration': answers.setDuration(ev.value); break;
        case 'pain': answers.setPain(ev.value); break;
        case 'warning': answers.setWarning(ev.code, ev.value); show(ev.focus); break;  // may add a question
        default: break;
      }
    },
    onNext() {
      const errors = answers.errorsForStep(step, activeCodes);
      if (errors.length) return View.showErrors(errors, errors.some((x) => x.field === 'consistency') ? null : 'Please answer the highlighted questions.');
      if (step < Answers.STEPS.length - 1) { step++; show(); } else submit();
    },
    onBack() { step--; show(); },
    onGoto(n) { step = n; show(); },
  });

  // ---------------------------------------------------------------- 3–4. submit (FR-06 → FR-08)
  async function submit() {
    const check = answers.check(activeCodes); // the server checks again
    if (check.errors.length) { step = check.step; show(); return View.showErrors(Answers.fieldsOfStep(step, check.errors)); }

    const progress = View.showProcessing(['Checking your answers', 'Saving your assessment', 'Checking for warning signs', 'Comparing your answers with the model']);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const request = Api.submitAssessment(assessmentId, answers.data()).then((r) => ({ ok: true, r }), (err) => ({ ok: false, err }));
    for (let i = 0; i < 3; i++) { progress.mark(i, 'active'); await wait(420); }
    const out = await request;
    unsaved = false;
    const openResult = () => { location.href = `result.html?id=${encodeURIComponent(assessmentId)}`; };

    if (out.ok && out.r.status === 'urgent') {          // warning signs: no prediction (FR-07)
      progress.mark(2, 'stop');
      progress.addNote(2, '— warning signs found');
      progress.markSkipped(3);
      await wait(800);
      return openResult();
    }
    if (out.ok) {                                       // result ready (FR-08)
      progress.mark(3, 'active'); await wait(500);
      progress.mark(4, '');
      await wait(350);
      return openResult();
    }
    const err = out.err;
    if (err.status === 422) {                           // the server found a problem with an answer
      unsaved = true;
      step = Answers.firstStepWith(err.errors);
      show();
      return View.showErrors(Answers.fieldsOfStep(step, err.errors), err.message);
    }
    if (err.status === 409) return openResult();       // already submitted
    View.showFailure(err.message, err.status === 503);  // NFR-07: say so plainly, never guess
  }

  if (draft.description || draft.pain_level != null) View.toast('We carried over what you entered on the dashboard.');
  show();
})();
