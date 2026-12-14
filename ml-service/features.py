"""
Feature encoding shared by training and the prediction service.
The browser demo re-implements exactly this in frontend/js/models/model-runtime.js.

Vector layout:
    cat_<category>   one-hot complaint category
    pain_level       0–10  -> /10
    duration         bucket index 0–4 -> /4
    sym_<code>       0 absent, mild 1/3, moderate 2/3, severe 1
"""
from __future__ import annotations

from catalogue import CATEGORIES, CONDITIONS, DURATIONS, SEVERITIES, SYMPTOMS

MODEL_SYMPTOMS = [(c, n, cat) for c, n, cat, _ in SYMPTOMS if cat != "warning"]
FEATURE_NAMES = ([f"cat_{c}" for c in CATEGORIES] + ["pain_level", "duration"]
                 + [f"sym_{c}" for c, _, _ in MODEL_SYMPTOMS])
_DURATION_INDEX = {code: i for i, (code, _) in enumerate(DURATIONS)}
_SEVERITY_VALUE = {s: (i + 1) / 3 for i, s in enumerate(SEVERITIES)}
_INDEX = {name: i for i, name in enumerate(FEATURE_NAMES)}


class FeatureError(ValueError):
    pass


def build_vector(case: dict) -> list[float]:
    """case = {category, pain_level, duration, symptoms:[{code, severity}]}"""
    if case.get("category") not in CATEGORIES:
        raise FeatureError("Unsupported complaint category")
    pain = case.get("pain_level")
    if not isinstance(pain, int) or not 0 <= pain <= 10:
        raise FeatureError("pain_level must be an integer 0–10")
    if case.get("duration") not in _DURATION_INDEX:
        raise FeatureError("Unknown duration")

    v = [0.0] * len(FEATURE_NAMES)
    v[_INDEX[f"cat_{case['category']}"]] = 1.0
    v[_INDEX["pain_level"]] = pain / 10
    v[_INDEX["duration"]] = _DURATION_INDEX[case["duration"]] / 4
    for s in case.get("symptoms", []):
        key = f"sym_{s.get('code')}"
        if key not in _INDEX:
            continue  # warning signs and unknown codes never reach the model
        if s.get("severity") not in _SEVERITY_VALUE:
            raise FeatureError(f"Invalid severity for {s.get('code')}")
        v[_INDEX[key]] = _SEVERITY_VALUE[s["severity"]]
    return v


def masked_scores(scores, classes, category):
    """Keep only outputs that belong to the selected complaint category,
    re-normalise, and return [(class, score)] sorted high→low."""
    pairs = [(c, float(s)) for c, s in zip(classes, scores) if CONDITIONS[c]["category"] == category]
    total = sum(s for _, s in pairs) or 1.0
    return sorted(((c, s / total) for c, s in pairs), key=lambda p: p[1], reverse=True)
