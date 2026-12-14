/*
 * Tudie – adaptive questionnaire definition (FR-05).
 * Shared by the browser and the Express API.
 *
 * Questions depend on the main complaint (category) and on previous answers
 * (showIf). Every answer is converted into catalogue symptoms so it can be
 * stored in Assessment_Symptom exactly as the ERD describes.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./catalogue'));
  else root.TudieQuestionnaire = factory(root.TudieCatalogue);
})(typeof self !== 'undefined' ? self : this, function (CAT) {
  'use strict';

  // 'auto' severity = follows the patient's overall pain level
  const yes = (code) => [{ value: 'yes', label: 'Yes', adds: [{ code, severity: 'auto' }] }, { value: 'no', label: 'No', adds: [] }];
  const selected = (a, code) => (a.symptoms || []).some((s) => s.code === code);

  const SYMPTOM_STEP = {
    injury: ['pain_on_movement', 'swelling', 'bruising', 'joint_instability', 'muscle_tightness', 'reduced_range', 'stiffness'],
    headache: ['throbbing_pain', 'band_pressure', 'one_sided_pain', 'light_sensitivity', 'facial_pressure', 'neck_tension', 'nausea', 'vomiting', 'nasal_congestion', 'runny_nose', 'fatigue', 'fever'],
    respiratory: ['cough', 'sore_throat', 'runny_nose', 'nasal_congestion', 'sneezing', 'body_aches', 'fatigue', 'itchy_eyes', 'chills'],
    digestive: ['nausea', 'vomiting', 'diarrhoea', 'abdominal_cramps', 'bloating', 'heartburn', 'upper_abdominal_pain', 'loss_of_appetite', 'fever', 'fatigue'],
  };

  const BODY_AREAS = [
    { value: 'ankle_foot', label: 'Ankle or foot' }, { value: 'knee', label: 'Knee' },
    { value: 'leg', label: 'Thigh or lower leg' }, { value: 'hip_back', label: 'Hip or back' },
    { value: 'shoulder_arm', label: 'Shoulder or arm' }, { value: 'wrist_hand', label: 'Wrist or hand' },
    { value: 'other', label: 'Somewhere else' },
  ];

  const FOLLOW_UPS = {
    injury: [
      { id: 'inj_mech', text: 'How did it start?', type: 'choice', options: [
        { value: 'twist', label: 'I twisted or rolled it', adds: [{ code: 'mech_twist', severity: 'auto' }] },
        { value: 'impact', label: 'A knock, hit or fall', adds: [{ code: 'mech_impact', severity: 'auto' }] },
        { value: 'overstretch', label: 'Sprinting, lifting or over-stretching', adds: [{ code: 'mech_overstretch', severity: 'auto' }] },
        { value: 'gradual', label: 'It built up gradually over weeks', adds: [{ code: 'gradual_onset_activity', severity: 'auto' }] },
        { value: 'unsure', label: "I'm not sure", adds: [] },
      ] },
      { id: 'inj_pop', text: 'Did you hear or feel a "pop" at the moment it happened?', type: 'yesno', options: yes('heard_pop'),
        showIf: (a) => ['twist', 'impact', 'overstretch'].includes((a.followups || {}).inj_mech) },
      { id: 'inj_weight', text: 'Can you put weight on it, or use it normally?', type: 'choice', options: [
        { value: 'normal', label: 'Yes, normally', adds: [] },
        { value: 'partly', label: 'Partly — it hurts', adds: [{ code: 'difficulty_bearing_weight', severity: 'moderate' }] },
        { value: 'no', label: 'No, not at all', adds: [{ code: 'difficulty_bearing_weight', severity: 'severe' }] },
      ] },
      { id: 'inj_bone', text: 'Does it hurt when you press directly on the bone?', type: 'yesno', options: yes('tenderness_bone') },
    ],
    headache: [
      { id: 'ha_onset', text: 'How did this headache start?', type: 'choice', options: [
        { value: 'gradual', label: 'Gradually', adds: [] },
        { value: 'sudden', label: 'Very suddenly', adds: [] },
      ] },
      { id: 'ha_aura', text: 'Did you notice zig-zag lines, flashes or blind spots before it began?', type: 'yesno', options: yes('visual_aura'),
        showIf: (a) => selected(a, 'throbbing_pain') || selected(a, 'one_sided_pain') || selected(a, 'light_sensitivity') },
      { id: 'ha_activity', text: 'Does routine activity, like climbing stairs, make it worse?', type: 'yesno', options: yes('worse_activity') },
      { id: 'ha_bending', text: 'Is it worse when you bend forward?', type: 'yesno', options: yes('worse_bending') },
    ],
    respiratory: [
      { id: 're_onset', text: 'Did your symptoms come on suddenly (within a few hours)?', type: 'yesno', options: yes('sudden_onset') },
      { id: 're_fever', text: 'Do you have a fever, or feel hot and shivery?', type: 'yesno', options: yes('fever') },
      { id: 're_trigger', text: 'Are your symptoms worse around pollen, dust or pets?', type: 'yesno', options: yes('trigger_exposure') },
    ],
    digestive: [
      { id: 'di_meals', text: 'Is the discomfort worse after eating?', type: 'yesno', options: yes('pain_after_meals') },
      { id: 'di_bowel', text: 'Do your bowel habits switch between constipation and diarrhoea?', type: 'yesno', options: yes('alternating_bowel') },
      { id: 'di_relief', text: 'Do the cramps ease after going to the toilet?', type: 'yesno', options: yes('relief_after_toilet'),
        showIf: (a) => selected(a, 'abdominal_cramps') },
    ],
  };

  // Urgent warning-sign screening (FR-07). Each is a yes/no question.
  const W = (code, showIf) => ({ code, showIf });
  const WARNINGS = {
    common: [W('wf_breathing'), W('wf_chest_pain'), W('wf_confusion')],
    injury: [W('wf_deformity'), W('wf_numb_cold_limb', (a) => ['partly', 'no'].includes((a.followups || {}).inj_weight) || (a.followups || {}).inj_mech === 'impact'),
      W('wf_head_injury', (a) => (a.followups || {}).inj_mech === 'impact')],
    headache: [W('wf_one_side_weakness'), W('wf_thunderclap', (a) => (a.followups || {}).ha_onset === 'sudden'), W('wf_fever_stiff_neck'),
      W('wf_head_injury'), W('wf_head_injury_vomit', (a) => (a.warnings || {}).wf_head_injury === true)],
    respiratory: [W('wf_fever_stiff_neck', (a) => (a.followups || {}).re_fever === 'yes')],
    digestive: [W('wf_vomit_blood'), W('wf_severe_abdominal'), W('wf_no_fluids', (a) => selected(a, 'vomiting'))],
  };

  const symptomByCode = Object.fromEntries(CAT.symptoms.map((s) => [s.code, s]));

  function symptomsFor(category) {
    return (SYMPTOM_STEP[category] || []).map((c) => symptomByCode[c]).filter(Boolean);
  }

  function followUpsFor(category, answers) {
    return (FOLLOW_UPS[category] || []).filter((q) => !q.showIf || q.showIf(answers || {}));
  }

  function warningsFor(category, answers) {
    const list = [...WARNINGS.common, ...(WARNINGS[category] || [])];
    return list.filter((w) => !w.showIf || w.showIf(answers || {})).map((w) => symptomByCode[w.code]);
  }

  function severityFromPain(pain) {
    return pain <= 3 ? 'mild' : pain <= 6 ? 'moderate' : 'severe';
  }

  /** Converts answers into the Assessment_Symptom rows (code, severity, duration). */
  function toSymptomRows(answers) {
    const rows = new Map();
    const sev = severityFromPain(Number(answers.pain_level) || 0);
    (answers.symptoms || []).forEach((s) => rows.set(s.code, { code: s.code, severity: s.severity }));
    followUpsFor(answers.category, answers).forEach((q) => {
      const opt = q.options.find((o) => o.value === (answers.followups || {})[q.id]);
      (opt ? opt.adds : []).forEach((add) => {
        if (!rows.has(add.code)) rows.set(add.code, { code: add.code, severity: add.severity === 'auto' ? sev : add.severity });
      });
    });
    warningsFor(answers.category, answers).forEach((w) => {
      if ((answers.warnings || {})[w.code] === true) rows.set(w.code, { code: w.code, severity: null });
    });
    return [...rows.values()].map((r) => ({ ...r, duration: answers.duration }));
  }

  return { SYMPTOM_STEP, FOLLOW_UPS, BODY_AREAS, symptomsFor, followUpsFor, warningsFor, toSymptomRows, severityFromPain };
});
