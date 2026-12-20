# EVIDEX — Evidence-driven placement decisions

EVIDEX is a deterministic decision-support application for campus placement eligibility. It evaluates supplied placement policies and student records, resolves basic source authority, and returns one of three outcomes: `eligible`, `ineligible`, or `insufficient_info`, together with the document IDs used as evidence.

## Features

- Five working workspace sections: Overview, Eligibility Analyzer, Evidence Explorer, Policy Intelligence, and Testing Lab.
- FastAPI decision API with request validation and configurable CORS origins.
- Rule-based decision engine; the final eligibility decision does not depend on an LLM.
- Authority-aware fact selection: draft/proposed records have lower precedence than final/official records.
- Honest uncertainty for missing or conflicting facts.
- Evidence IDs are drawn from documents that support extracted facts; unrelated documents are not added as filler.
- Responsive dark interface and live backend health indicator.

## Requirements

- Python 3.12 recommended (the Windows launcher explicitly uses it).
- Node.js 20 or later and npm.
- Windows, macOS, or Linux.

## Run on Windows

Open two Command Prompt windows in the project directory.

**Terminal 1 — backend**

```cmd
run-backend.bat
```

The API starts at `http://127.0.0.1:8000`. API docs: `http://127.0.0.1:8000/docs`.

**Terminal 2 — frontend**

```cmd
run-frontend.bat
```

Vite prints the local frontend URL, normally `http://localhost:5173`.

If you prefer manual commands:

```cmd
cd backend
py -3.12 -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip setuptools wheel
pip install -r requirements.txt
uvicorn app.main:app --reload
```

In a second terminal:

```cmd
cd frontend
npm install
npm run dev
```

## Run tests

With the backend virtual environment activated, from `backend`:

```cmd
pytest -q
```

## API

`GET /api/health` — service health.

`GET /api/demo` — sample Nexa case decision.

`POST /api/context-war` — analyze a case.

Example request:

```json
{
  "case_id": "NEXA-001",
  "question": "Is Asha eligible for the Nexa placement drive?",
  "documents": [
    {"id":"D1","type":"final_policy","content":"Final official Nexa placement policy: minimum CGPA 7.0 and zero active backlogs."},
    {"id":"D2","type":"draft_policy","content":"Draft policy: minimum CGPA 7.5."},
    {"id":"D3","type":"student_record","content":"Asha has a CGPA of 7.2."},
    {"id":"D5","type":"student_record","content":"Asha has no active backlogs."}
  ]
}
```

Expected response:

```json
{"case_id":"NEXA-001","decision":"eligible","evidence":["D1","D3","D5"]}
```

## Configuration

Frontend: copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL` if the API is hosted elsewhere.

Backend: set `CORS_ORIGINS` to a comma-separated list of allowed frontend origins in production. The local defaults allow Vite on port 5173.

## Important limitations

This is a hackathon prototype, not an automated hiring authority. The current engine extracts a limited set of CGPA and active-backlog facts from structured fields and common English phrasing. It does not yet perform robust entity resolution across multiple students or companies, parse every possible placement criterion, or prove that a correction supersedes a particular source record. Review decisions and source documents before operational use. The Policy Intelligence page's authority labels are heuristic UI indicators, not a separate legal or policy adjudication service.

## Deployment

- Frontend: deploy the `frontend` directory to Vercel and configure `VITE_API_URL` with the deployed backend URL.
- Backend: deploy the `backend` directory to a Python host. Set `CORS_ORIGINS` to the deployed frontend origin. Use the provided `render.yaml` as a starting point and verify the host's build/start settings before publishing.
- The frontend and backend must both be publicly reachable for a live demo.

## Team

CodeVelocity — EVIDEX, Klymb AI Hackathon 2026.
