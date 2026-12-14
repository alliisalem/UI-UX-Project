/*
 * PREDICTION MODEL: talks to the Python ML service (SRS §5.2, FR-08, NFR-02, NFR-07).
 * Sends validated features only; any failure becomes PredictionUnavailable,
 * which the API turns into a controlled 503 — never an invented prediction.
 */
class PredictionUnavailable extends Error {}

function createPredictionService({ url, key, timeoutMs, fetchImpl = fetch }) {
  return {
    async predict(modelKey, features) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const started = Date.now();
      try {
        const response = await fetchImpl(`${url}/predict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Service-Key': key },
          body: JSON.stringify({ model_key: modelKey, features }),
          signal: ctrl.signal,
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new PredictionUnavailable(body.error || `Prediction service returned ${response.status}`);
        if (typeof body.predicted_condition !== 'string' || typeof body.model_score !== 'number') throw new PredictionUnavailable('Prediction service returned an unexpected response');
        return { ...body, elapsed_ms: Date.now() - started };
      } catch (e) {
        if (e instanceof PredictionUnavailable) throw e;
        throw new PredictionUnavailable(e.name === 'AbortError' ? `Prediction timed out after ${timeoutMs} ms` : 'Prediction service is unreachable');
      } finally {
        clearTimeout(timer);
      }
    },
    async health() {
      try {
        const r = await fetchImpl(`${url}/health`, { signal: AbortSignal.timeout(1500) });
        return r.ok;
      } catch (e) {
        return false;
      }
    },
  };
}

/** Lazily created client for the configured service (tests use createPredictionService directly). */
let client;
const get = () => {
  if (!client) {
    const env = require('../config/env'); // loaded on first use, so tests can run without a .env file
    client = createPredictionService({ url: env.mlUrl, key: env.mlKey, timeoutMs: env.mlTimeoutMs });
  }
  return client;
};

module.exports = {
  createPredictionService,
  PredictionUnavailable,
  predict: (modelKey, features) => get().predict(modelKey, features),
  isUp: () => get().health(),
};
