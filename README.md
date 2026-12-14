# Tudie – AI-assisted symptom and injury assessment

Implements the *Tudie Software Requirements Specification v1.0* (Ali Salem, 8 November 2026).
Educational prototype, **not a medical device** (SRS §2.5). Code follows MVC; see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

```
frontend/     website (HTML, CSS, JS models / views / controllers)
backend/      Node.js + Express REST API
ml-service/   Python + scikit-learn: training and Flask prediction service
docs/         ARCHITECTURE.md
```

## Running it

### Demo mode (no setup)
Open `frontend/index.html` in a browser. With no API running, a built-in demo server answers the same
routes with the same rules and stores data in `localStorage`. Predictions use the real trained
Logistic Regression model.

| Account | Email | Password |
|---|---|---|
| Patient | hussain@tudie.demo | Demo123! |
| Patient | ava@tudie.demo | Demo123! |
| Admin | admin@tudie.demo | Admin123! |

### Full system
```
Browser ──▶ Express API ──▶ Supabase (Auth + PostgreSQL)
                 └────────▶ Python ML service (Flask)
```
Needs Node.js 18+ and Python 3.10+. The Supabase connection is set in `backend/.env`.

```bash
# Terminal 1: ML service → http://localhost:5001
cd ml-service
pip install -r requirements.txt
python app.py

# Terminal 2: API + website → http://localhost:3000
cd backend
npm install
npm run create-admin -- --email you@example.com --name "Your Name" --password "Str0ngPass"
npm start
```

## Requirement traceability

| ID | Implemented in |
|---|---|
| FR-01 Register | `register.*`, `auth.model.registerPatient` |
| FR-02 Log in/out | `login.*`, `auth.model` (Supabase Auth), `middleware/auth.js`; refresh tokens, password reset, rate limiting |
| FR-03 Profile | `settings.*`, `account.model.saveProfile` |
| FR-04 Start | `assessment.model.start` |
| FR-05 Questionnaire | `questionnaire.js`, `answers.model.js`, `assessment.view.js` |
| FR-06 Validate | `validation.js`, in the browser and again on the server |
| FR-07 Warning signs | `safety.js`: 15 rules checked before the ML model |
| FR-08 Prediction | `prediction.model.js` → Flask `/predict` |
| FR-09 Result | `result.*` |
| FR-10 History | `history.*`, `assessment.model.list` |
| FR-11 Accounts | `admin.*`, `account.model.updateAsAdmin` |
| FR-12 Catalogue | `symptom.model` |
| FR-13 Model metadata | `mlModel.model` |
| FR-14 Performance | Admin → Model performance (metrics from `train.py`) |
| FR-15 Store | `assessment`, `assessment_symptom`, `result` tables |
| NFR-01/02 | ML timeout `ML_TIMEOUT_MS` (5 s) |
| NFR-03 | Auth middleware, ownership filters, Row Level Security |
| NFR-04 | Passwords only in Supabase Auth |
| NFR-05 | Synthetic training data, fictional demo users |
| NFR-06 | 5 short steps in plain language |
| NFR-07 | ML failure → 503, no result stored |
| NFR-08 | MVC in frontend and backend (see `docs/ARCHITECTURE.md`) |
| NFR-09 | Responsive down to 360 px |
| NFR-10 | Labels, keyboard support, readable font, larger-text option |
| NFR-11 | Result shows model name, type and version |
| NFR-12 | Notice on every result |

## Categories
* **Injury:** muscle strain, ligament sprain, contusion, overuse tendon pain
* **Headache:** tension-type, migraine-type, sinus-related
* **Cold & flu:** common cold, flu-like illness, allergic rhinitis
* **Stomach:** gastroenteritis, indigestion/reflux, irritable bowel

## Model results (synthetic test set, 1,300 cases)
| Model | Accuracy | Macro F1 |
|---|---|---|
| Decision Tree | 0.751 | 0.750 |
| **Random Forest** (active) | 0.828 | 0.828 |
| Logistic Regression (demo mode) | 0.811 | 0.812 |

## Changes to the Milestone 1 ERD
Added: `symptom.code`, `symptom.is_active`, `assessment.created_at`, `assessment.complaint_category`,
a `started` status, `model.model_key`, `metrics`, `trained_at`, `notes`, and `result.details`.
Warning-sign answers are stored in `assessment_symptom`.

## Safety note
Warning-sign rules are educational and must be clinically reviewed before real use (SRS §10).
