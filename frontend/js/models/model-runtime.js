/*
 * Tudie – in-browser runtime for the exported Logistic Regression model.
 * Used ONLY by the offline demo mode. In the full system the Express API calls
 * the Python ML service instead. Output shape matches ml-service/app.py /predict.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./catalogue'), require('./demo-model'));
  else root.TudieModelRuntime = factory(root.TudieCatalogue, root.TudieDemoModel);
})(typeof self !== 'undefined' ? self : this, function (CAT, MODEL) {
  'use strict';

  const DUR = Object.fromEntries(CAT.durations.map((d, i) => [d.code, i]));
  const SEV = Object.fromEntries(CAT.severities.map((s, i) => [s, (i + 1) / 3]));
  const IDX = Object.fromEntries(MODEL.feature_names.map((n, i) => [n, i]));

  function buildVector(f) {
    const v = new Array(MODEL.feature_names.length).fill(0);
    v[IDX['cat_' + f.category]] = 1;
    v[IDX.pain_level] = f.pain_level / 10;
    v[IDX.duration] = DUR[f.duration] / 4;
    (f.symptoms || []).forEach((s) => {
      const i = IDX['sym_' + s.code];
      if (i !== undefined) v[i] = SEV[s.severity];
    });
    return v;
  }

  function band(ranked) {
    const margin = ranked[0][1] - (ranked[1] ? ranked[1][1] : 0);
    if (margin >= 0.4) return { band: 'clear', margin: +margin.toFixed(3), explanation: 'Your answers fit this pattern noticeably better than the alternatives.' };
    if (margin >= 0.15) return { band: 'moderate', margin: +margin.toFixed(3), explanation: 'This pattern fits best, but another one is also reasonably close.' };
    return { band: 'low', margin: +margin.toFixed(3), explanation: 'Several patterns fit your answers similarly — treat this result with extra caution.' };
  }

  function predict(features) {
    const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
    const x = buildVector(features);
    const logits = MODEL.coef.map((row, k) => row.reduce((sum, w, j) => sum + w * x[j], MODEL.intercept[k]));
    const max = Math.max(...logits);
    const exp = logits.map((l) => Math.exp(l - max));
    const total = exp.reduce((a, b) => a + b, 0);
    let pairs = MODEL.classes.map((c, k) => [c, exp[k] / total]).filter(([c]) => CAT.conditions[c].category === features.category);
    const sub = pairs.reduce((a, p) => a + p[1], 0) || 1;
    pairs = pairs.map(([c, s]) => [c, s / sub]).sort((a, b) => b[1] - a[1]);
    const [topKey, topScore] = pairs[0];
    return {
      model_name: MODEL.model_name,
      model_version: MODEL.version,
      predicted_condition: topKey,
      predicted_label: CAT.conditions[topKey].label,
      model_score: +topScore.toFixed(4),
      alternatives: pairs.slice(1, 3).map(([c, s]) => ({ condition: c, label: CAT.conditions[c].label, score: +s.toFixed(4) })),
      uncertainty: band(pairs),
      score_note: 'Model score, not a calibrated probability (calibration not evaluated).',
      inference_ms: +(((typeof performance !== 'undefined' ? performance : Date).now() - t0)).toFixed(2),
    };
  }

  return { predict, buildVector, model: MODEL };
});
