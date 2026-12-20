import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import ContextWarRequest, ContextWarResponse
from app.engine import analyze


app = FastAPI(
    title="EVIDEX API",
    version="1.1.0",
    description="Evidence-driven campus placement eligibility decisions.",
)

default_origins = (
    "https://evidex-eight.vercel.app,"
    "http://localhost:5173,"
    "http://127.0.0.1:5173,"
    "http://localhost:5174,"
    "http://127.0.0.1:5174"
)

origins = [
    item.strip()
    for item in os.getenv("CORS_ORIGINS", default_origins).split(",")
    if item.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {
        "status": "online",
        "service": "EVIDEX",
        "version": app.version,
    }


@app.post("/api/context-war", response_model=ContextWarResponse)
def context_war(payload: ContextWarRequest):
    try:
        return analyze(payload.model_dump())
    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/demo", response_model=ContextWarResponse)
def demo():
    payload = {
        "case_id": "NEXA-001",
        "question": "Is Asha eligible for the Nexa placement drive?",
        "documents": [
            {
                "id": "D1",
                "type": "final_policy",
                "content": "Final official Nexa placement policy: minimum CGPA 7.0 and zero active backlogs.",
            },
            {
                "id": "D2",
                "type": "draft_policy",
                "content": "Draft policy: minimum CGPA 7.5.",
            },
            {
                "id": "D3",
                "type": "student_record",
                "content": "Asha has a CGPA of 7.2.",
            },
            {
                "id": "D5",
                "type": "student_record",
                "content": "Asha has no active backlogs.",
            },
        ],
    }

    return analyze(payload)