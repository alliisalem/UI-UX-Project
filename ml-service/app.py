"""
Tudie ML Prediction Service (SRS §2.1, §5.2: Express API <-> Python ML service).

    pip install -r requirements.txt
    python train.py          # once, creates artifacts/
    python app.py            # http://localhost:5001

Endpoints
    GET  /health
    GET  /models                     recorded metadata + metrics
    POST /predict                    { model_key?, features: {category, pain_level, duration, symptoms:[{code, severity}]} }

The service never logs in as a user; it is called only by the backend, which
sends an X-Service-Key header that must match ML_SERVICE_KEY.
"""
from __future__ import annotations

import json
import os
import time
from pathlib import Path

import joblib
from flask import Flask, jsonify, request

from catalogue import CONDITIONS
from features import FeatureError, build_vector, masked_scores

ROOT = Path(__file__).resolve().parent
ARTIFACTS = ROOT / "artifacts"
SERVICE_KEY = os.environ.get("ML_SERVICE_KEY", "dev-ml-key")

app = Flask(__name__)
_registry: dict | None = None
_models: dict = {}


def registry() -> dict:
    global _registry
    if _registry is None:
        _registry = json.loads((ARTIFACTS / "registry.json").read_text())
    return _registry


def load_model(key: str):
    if key not in _models:
        entry = next((m for m in registry()["models"] if m["key"] == key), None)
        if entry is None:
            raise KeyError(key)
        _models[key] = (entry, joblib.load(ARTIFACTS / entry["file"]))
    return _models[key]


def confidence_band(ranked) -> dict:
    top = ranked[0][1]
    margin = top - (ranked[1][1] if len(ranked) > 1 else 0)
    if margin >= 0.4:
        band, text = "clear", "Your answers fit this pattern noticeably better than the alternatives."
    elif margin >= 0.15:
        band, text = "moderate", "This pattern fits best, but another one is also reasonably close."
    else:
        band, text = "low", "Several patterns fit your answers similarly — treat this result with extra caution."
    return {"band": band, "margin": round(margin, 3), "explanation": text}


@app.before_request
def check_key():
    if request.path != "/health" and request.headers.get("X-Service-Key") != SERVICE_KEY:
        return jsonify(error="unauthorised service call"), 401


@app.get("/health")
def health():
    return jsonify(status="ok", models=[m["key"] for m in registry()["models"]])


@app.get("/models")
def models():
    return jsonify(registry()["models"])


@app.post("/predict")
def predict():
    body = request.get_json(silent=True) or {}
    key = body.get("model_key") or next((m["key"] for m in registry()["models"] if m["is_active"]), None)
    if not key:
        return jsonify(error="No active model is configured"), 503
    try:
        entry, model = load_model(key)
    except (KeyError, FileNotFoundError):
        return jsonify(error=f"Model '{key}' is not available on the prediction service"), 503

    features = body.get("features") or {}
    try:
        vector = build_vector(features)
    except FeatureError as e:
        return jsonify(error=str(e)), 422

    t0 = time.perf_counter()
    scores = model.predict_proba([vector])[0]
    ranked = masked_scores(scores, list(model.classes_), features["category"])
    elapsed = round((time.perf_counter() - t0) * 1000, 2)

    top_key, top_score = ranked[0]
    return jsonify(
        model_key=key,
        model_name=entry["model_name"],
        model_version=entry["version"],
        predicted_condition=top_key,
        predicted_label=CONDITIONS[top_key]["label"],
        model_score=round(top_score, 4),
        alternatives=[{"condition": c, "label": CONDITIONS[c]["label"], "score": round(s, 4)} for c, s in ranked[1:3]],
        uncertainty=confidence_band(ranked),
        score_note="Model score, not a calibrated probability (calibration not evaluated).",
        inference_ms=elapsed,
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5001)))
