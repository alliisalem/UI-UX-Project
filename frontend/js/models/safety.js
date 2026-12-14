/*
 * Tudie – urgent warning-sign rules (FR-07, SRS §10).
 * Runs BEFORE any model prediction. If a rule fires, the model is not called.
 *
 * These rules are a conservative educational prototype and must be reviewed
 * against reliable clinical guidance before any real-world use.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TudieSafety = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const has = (rows, code) => rows.some((r) => r.code === code);
  const sev = (rows, code) => (rows.find((r) => r.code === code) || {}).severity;

  const RULES = [
    { id: 'R01', level: 'emergency', when: (r) => has(r, 'wf_breathing'), reason: 'Severe difficulty breathing' },
    { id: 'R02', level: 'emergency', when: (r) => has(r, 'wf_chest_pain'), reason: 'Chest pain or pressure' },
    { id: 'R03', level: 'emergency', when: (r) => has(r, 'wf_one_side_weakness'), reason: 'Sudden weakness, numbness or drooping on one side' },
    { id: 'R04', level: 'emergency', when: (r) => has(r, 'wf_confusion'), reason: 'Confusion, fainting or loss of consciousness' },
    { id: 'R05', level: 'emergency', when: (r) => has(r, 'wf_thunderclap'), reason: "Sudden, severe 'worst ever' headache" },
    { id: 'R06', level: 'emergency', when: (r) => has(r, 'wf_fever_stiff_neck'), reason: 'Fever with a stiff neck or a non-fading rash' },
    { id: 'R07', level: 'emergency', when: (r) => has(r, 'wf_head_injury') && has(r, 'wf_head_injury_vomit'), reason: 'Vomiting after a head injury' },
    { id: 'R08', level: 'emergency', when: (r) => has(r, 'wf_deformity'), reason: 'Limb looks deformed or bone is visible' },
    { id: 'R09', level: 'emergency', when: (r) => has(r, 'wf_numb_cold_limb'), reason: 'Limb below the injury is numb, pale or cold' },
    { id: 'R10', level: 'emergency', when: (r) => has(r, 'wf_vomit_blood'), reason: 'Vomiting blood, or black or bloody stools' },
    { id: 'R11', level: 'urgent', when: (r) => has(r, 'wf_head_injury'), reason: 'Headache or injury after a recent blow to the head' },
    { id: 'R12', level: 'urgent', when: (r) => has(r, 'wf_severe_abdominal'), reason: 'Severe stomach pain that is constant and worsening' },
    { id: 'R13', level: 'urgent', when: (r) => has(r, 'wf_no_fluids'), reason: 'Unable to keep fluids down for over 24 hours' },
    { id: 'R14', level: 'urgent', when: (r) => has(r, 'tenderness_bone') && sev(r, 'difficulty_bearing_weight') === 'severe',
      reason: 'Bone tenderness and unable to bear weight — a possible fracture needs assessment' },
    { id: 'R15', level: 'urgent', when: (r, a) => a.category === 'injury' && Number(a.pain_level) >= 9, reason: 'Very severe pain after an injury' },
  ];

  const GUIDANCE = {
    emergency: {
      title: 'Seek emergency care now',
      action: 'Call your local emergency number or go to the nearest emergency department straight away.',
      numbers: 'Egypt: 123 (ambulance) · UAE: 998 (ambulance) · Elsewhere: your local emergency number',
    },
    urgent: {
      title: 'Get medical help today',
      action: 'Contact a doctor or visit an urgent-care clinic today. If you get worse, call your local emergency number.',
      numbers: 'Egypt: 123 (ambulance) · UAE: 998 (ambulance) · Elsewhere: your local emergency number',
    },
  };

  /** @returns {{triggered:boolean, level?:string, reasons:string[], rule_ids:string[], guidance?:object}} */
  function check(rows, answers) {
    const fired = RULES.filter((rule) => rule.when(rows, answers || {}));
    if (!fired.length) return { triggered: false, reasons: [], rule_ids: [] };
    const level = fired.some((f) => f.level === 'emergency') ? 'emergency' : 'urgent';
    const relevant = fired.filter((f) => level === 'urgent' || f.level === 'emergency');
    return { triggered: true, level, reasons: relevant.map((f) => f.reason), rule_ids: relevant.map((f) => f.id), guidance: GUIDANCE[level] };
  }

  return { RULES, GUIDANCE, check };
});
