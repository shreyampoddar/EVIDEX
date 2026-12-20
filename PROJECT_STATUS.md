# EVIDEX project status

## Included in this package
- Five distinct frontend workspace views.
- Live backend connection indicator.
- Functional eligibility analyzer calling the FastAPI endpoint.
- Evidence explorer with client-side search over loaded case documents.
- Policy intelligence view for supplied policy records with heuristic authority labels.
- Testing lab that sends five test scenarios to the running API.
- Updated profile display: Shreyam Kumar Poddar.
- Deterministic CGPA/backlog decision engine and expanded backend unit tests.
- Windows launch scripts configured for Python 3.12.

## Verification required on the target machine
- Run `pytest -q` in the backend virtual environment.
- Run `npm install` and `npm run build` in `frontend`.
- Test the frontend against the running backend.
- Deploy both services and verify the public URLs.
- Review challenge-specific evidence scoring and test data against the official challenge packet before submission.

## Known limitations
- The current engine supports common CGPA and active-backlog requirements, not arbitrary placement rules.
- Student/company entity matching and correction-to-source lineage need further implementation for broader datasets.
- Overview metrics are live session metrics, not historical analytics.
- No persistent database or authentication is included in this prototype.
