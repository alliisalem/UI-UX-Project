"""
Tudie – model training and evaluation.

    python train.py

1. Generates a SYNTHETIC labelled dataset from the condition profiles in
   catalogue.py (NFR-05: no real health data is used).
2. Trains the three candidate models named in SRS §11 (Decision Tree,
   Random Forest, Logistic Regression) and evaluates them on a held-out set.
3. Saves each model + its recorded metrics to artifacts/ and marks the best
   (by macro F1) as active in artifacts/registry.json.
4. Generates shared files for the rest of the system:
      ../frontend/js/models/catalogue.js
      ../frontend/js/models/demo-model.js   (Logistic Regression weights for the browser demo)
      ../frontend/js/models/model-registry.js (recorded metrics, seeds the browser demo)
      ../database/seed.sql

The metrics written here are the only metrics the admin dashboard shows
(FR-14: "metrics are not invented by the system").
"""
from __future__ import annotations

import json
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

from catalogue import CATEGORIES, CONDITIONS, DURATIONS, SEVERITIES, SYMPTOMS, URGENCY_LEVELS
from features import FEATURE_NAMES, MODEL_SYMPTOMS, build_vector, masked_scores

ROOT = Path(__file__).resolve().parent
ARTIFACTS = ROOT / "artifacts"
FRONTEND_SHARED = ROOT.parent / "frontend" / "js" / "models"
DATABASE = ROOT.parent / "database"

SEED = 42
SAMPLES_PER_CONDITION = 500
DATASET_VERSION = "synthetic-v1"
LABEL_NOISE = 0.10


# ---------------------------------------------------------------------------
# 1. Synthetic data
# ---------------------------------------------------------------------------
def sample_case(rng: np.random.Generator, profile: dict) -> dict:
    pain = int(np.clip(round(rng.normal(*profile["pain"])), 0, 10))
    dur = int(rng.choice(len(DURATIONS), p=np.array(profile["dur"]) / sum(profile["dur"])))
    symptoms = []
    for code, _name, cat in MODEL_SYMPTOMS:
        base = 0.12 if cat == profile["category"] else 0.02
        p = profile["sym"].get(code, base)
        p = float(np.clip(p * rng.uniform(0.65, 1.0) + rng.normal(0, 0.05), 0, 1))  # people report inconsistently
        if rng.random() < p:
            # severity loosely follows pain level
            centre = 0 if pain <= 3 else (1 if pain <= 6 else 2)
            probs = np.full(3, 0.15)
            probs[centre] = 0.7
            symptoms.append({"code": code, "severity": SEVERITIES[int(rng.choice(3, p=probs / probs.sum()))]})
    return {"category": profile["category"], "pain_level": pain, "duration": DURATIONS[dur][0], "symptoms": symptoms}


def make_dataset():
    rng = np.random.default_rng(SEED)
    X, y, cats = [], [], []
    for key, profile in CONDITIONS.items():
        for _ in range(SAMPLES_PER_CONDITION):
            case = sample_case(rng, profile)
            X.append(build_vector(case))
            # ~10% of cases are labelled as a neighbouring condition in the same category,
            # imitating real-world ambiguity between similar presentations
            if rng.random() < LABEL_NOISE:
                same = [k for k, v in CONDITIONS.items() if v["category"] == profile["category"] and k != key]
                y.append(str(rng.choice(same)))
            else:
                y.append(key)
            cats.append(case["category"])
    return np.array(X), np.array(y), np.array(cats)


# ---------------------------------------------------------------------------
# 2. Train + evaluate
# ---------------------------------------------------------------------------
CANDIDATES = {
    "decision_tree": ("Decision Tree", "DecisionTreeClassifier", lambda: DecisionTreeClassifier(max_depth=10, min_samples_leaf=3, random_state=SEED)),
    "random_forest": ("Random Forest", "RandomForestClassifier", lambda: RandomForestClassifier(n_estimators=200, min_samples_leaf=2, random_state=SEED, n_jobs=-1)),
    "logistic_regression": ("Logistic Regression", "LogisticRegression", lambda: LogisticRegression(max_iter=3000, C=0.5)),
}


def evaluate(model, X_test, y_test, cats_test):
    classes = list(model.classes_)
    t0 = time.perf_counter()
    proba = model.predict_proba(X_test)
    elapsed_ms = (time.perf_counter() - t0) * 1000 / len(X_test)
    preds = []
    for row, cat in zip(proba, cats_test):
        ranked = masked_scores(row, classes, cat)
        preds.append(ranked[0][0])
    preds = np.array(preds)
    per_class = f1_score(y_test, preds, average=None, labels=classes)
    return {
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "precision_macro": round(float(precision_score(y_test, preds, average="macro", zero_division=0)), 4),
        "recall_macro": round(float(recall_score(y_test, preds, average="macro", zero_division=0)), 4),
        "f1_macro": round(float(f1_score(y_test, preds, average="macro")), 4),
        "f1_per_class": {c: round(float(v), 4) for c, v in zip(classes, per_class)},
        "avg_inference_ms": round(elapsed_ms, 4),
        "n_train": None,
        "n_test": int(len(y_test)),
        "dataset": DATASET_VERSION,
        "calibration_evaluated": False,
    }


def main():
    ARTIFACTS.mkdir(exist_ok=True)
    FRONTEND_SHARED.mkdir(parents=True, exist_ok=True)
    DATABASE.mkdir(exist_ok=True)

    X, y, cats = make_dataset()
    X_tr, X_te, y_tr, y_te, c_tr, c_te = train_test_split(X, y, cats, test_size=0.2, stratify=y, random_state=SEED)
    trained_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat()

    registry = []
    fitted = {}
    for key, (name, mtype, factory) in CANDIDATES.items():
        model = factory().fit(X_tr, y_tr)
        metrics = evaluate(model, X_te, y_te, c_te)
        metrics["n_train"] = int(len(y_tr))
        joblib.dump(model, ARTIFACTS / f"{key}.joblib")
        fitted[key] = model
        registry.append({
            "key": key, "model_name": f"Tudie {name}", "model_type": mtype, "version": "1.0.0",
            "file": f"{key}.joblib", "is_active": False, "trained_at": trained_at, "metrics": metrics,
        })
        print(f"{name:<22} acc={metrics['accuracy']:.3f}  f1={metrics['f1_macro']:.3f}  {metrics['avg_inference_ms']:.3f} ms/case")

    best = max(registry, key=lambda r: r["metrics"]["f1_macro"])
    best["is_active"] = True
    print(f"Active model: {best['model_name']}")

    (ARTIFACTS / "registry.json").write_text(json.dumps({
        "feature_names": FEATURE_NAMES, "models": registry}, indent=2))

    write_catalogue_js()
    write_demo_model_js(fitted["logistic_regression"], next(r for r in registry if r["key"] == "logistic_regression"))
    write_seed_sql(registry)
    (FRONTEND_SHARED / "model-registry.js").write_text(HEADER + UMD % ("TudieModelRegistry", json.dumps(
        [{k: r[k] for k in ("key", "model_name", "model_type", "version", "is_active", "trained_at", "metrics")} for r in registry], indent=1)))


# ---------------------------------------------------------------------------
# 3. Generated files
# ---------------------------------------------------------------------------
HEADER = "/* AUTO-GENERATED by ml-service/train.py — do not edit by hand. */\n"
UMD = """(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.%s = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  return %s;
});
"""


def write_catalogue_js():
    data = {
        "categories": CATEGORIES,
        "symptoms": [{"code": c, "name": n, "category": cat, "description": d} for c, n, cat, d in SYMPTOMS],
        "durations": [{"code": c, "label": l} for c, l in DURATIONS],
        "severities": SEVERITIES,
        "conditions": {k: {kk: v[kk] for kk in ("label", "category", "urgency", "summary", "advice", "see_doctor")}
                       for k, v in CONDITIONS.items()},
        "urgencyLevels": URGENCY_LEVELS,
        "featureNames": FEATURE_NAMES,
    }
    (FRONTEND_SHARED / "catalogue.js").write_text(HEADER + UMD % ("TudieCatalogue", json.dumps(data, indent=1)))


def write_demo_model_js(model: LogisticRegression, entry: dict):
    data = {
        "model_name": entry["model_name"], "model_type": entry["model_type"], "version": entry["version"],
        "classes": list(model.classes_),
        "coef": [[round(float(v), 5) for v in row] for row in model.coef_],
        "intercept": [round(float(v), 5) for v in model.intercept_],
        "feature_names": FEATURE_NAMES,
    }
    (FRONTEND_SHARED / "demo-model.js").write_text(HEADER + UMD % ("TudieDemoModel", json.dumps(data)))


def sql_str(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


def write_seed_sql(registry):
    lines = [
        "-- AUTO-GENERATED by ml-service/train.py — symptom catalogue and model metadata seed.",
        "-- Run after schema.sql.",
        "",
        "insert into public.symptom (code, symptom_name, description, category, is_active) values",
    ]
    rows = [f"  ({sql_str(c)}, {sql_str(n)}, {sql_str(d)}, {sql_str(cat)}, true)" for c, n, cat, d in SYMPTOMS]
    lines.append(",\n".join(rows) + "\non conflict (code) do nothing;\n")
    lines.append("-- Model metadata (created_by_admin_id is filled in once the first admin exists; see README).")
    lines.append("insert into public.model (model_key, model_name, model_type, version, is_active, metrics, trained_at) values")
    mrows = [f"  ({sql_str(r['key'])}, {sql_str(r['model_name'])}, {sql_str(r['model_type'])}, {sql_str(r['version'])}, "
             f"{'true' if r['is_active'] else 'false'}, {sql_str(json.dumps(r['metrics']))}::jsonb, {sql_str(r['trained_at'])})"
             for r in registry]
    lines.append(",\n".join(mrows) + "\non conflict (model_key, version) do nothing;\n")
    (DATABASE / "seed.sql").write_text("\n".join(lines))


if __name__ == "__main__":
    main()
