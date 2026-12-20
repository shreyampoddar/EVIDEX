import re
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Fact:
    key: str
    value: Any
    document_id: str
    authority: int
    kind: str


def document_id(document: dict[str, Any]) -> str:
    value = document.get("id", document.get("document_id", document.get("doc_id")))
    return str(value).strip() if value is not None else ""


def document_text(document: dict[str, Any]) -> str:
    parts: list[str] = []
    for key in ("content", "text", "body", "description"):
        value = document.get(key)
        if isinstance(value, str):
            parts.append(value)
    data = document.get("data")
    if isinstance(data, dict):
        parts.extend(f"{key}: {value}" for key, value in data.items())
    return " ".join(parts)


def authority(document: dict[str, Any], text: str) -> int:
    kind = str(document.get("type", document.get("record_type", ""))).lower()
    status = str(document.get("status", "")).lower()
    value = f"{kind} {status} {text.lower()}"
    if any(term in value for term in ("draft", "proposed", "superseded", "outdated", "withdrawn")):
        return 1
    if any(term in value for term in ("correction", "corrected", "amended", "official update")):
        return 5
    if "final_policy" in kind or ("final" in value and "policy" in value) or "approved policy" in value or "effective policy" in value:
        return 4
    if "official" in value or "verified" in value or "transcript" in value:
        return 3
    return 2


def _number(value: Any) -> float | None:
    if isinstance(value, bool):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if 0 <= number <= 10 else None


def _backlog_count(value: Any) -> int | None:
    if isinstance(value, bool):
        return int(value)
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return int(value) if value >= 0 and float(value).is_integer() else None
    if isinstance(value, list):
        return len(value)
    text = str(value).strip().lower()
    if text in {"none", "no", "zero", "nil", "false"}:
        return 0
    match = re.search(r"\d+", text)
    return int(match.group()) if match else None


def extract_facts(document: dict[str, Any]) -> list[Fact]:
    doc_id = document_id(document)
    text = document_text(document)
    lower = text.lower()
    doc_type = str(document.get("type", document.get("record_type", ""))).lower()
    level = authority(document, text)
    data = document.get("data") if isinstance(document.get("data"), dict) else document
    facts: list[Fact] = []

    policy_keys = ("minimum_cgpa", "cgpa_threshold", "required_cgpa")
    student_keys = ("cgpa", "student_cgpa")
    backlog_keys = ("active_backlogs", "backlogs", "backlog_count")

    for key in policy_keys:
        if key in data:
            value = _number(data[key])
            if value is not None:
                facts.append(Fact("minimum_cgpa", value, doc_id, level, "policy"))
                break
    for key in student_keys:
        if key in data:
            value = _number(data[key])
            if value is not None and "policy" not in doc_type:
                facts.append(Fact("cgpa", value, doc_id, level, "student"))
                break
    for key in backlog_keys:
        if key in data:
            value = _backlog_count(data[key])
            if value is not None and "policy" not in doc_type:
                facts.append(Fact("active_backlogs", value, doc_id, level, "student"))
                break

    if not any(f.key == "minimum_cgpa" for f in facts) and ("policy" in doc_type or "eligibility" in lower):
        patterns = (
            r"(?:minimum|min(?:imum)?|at least|>=?)\s*(?:cgpa\s*)?(\d+(?:\.\d+)?)",
            r"cgpa\s*(?:of|is|required)?\s*(\d+(?:\.\d+)?)\s*(?:or above|or higher|minimum)?",
        )
        for pattern in patterns:
            match = re.search(pattern, text, re.I)
            if match:
                value = _number(match.group(1))
                if value is not None:
                    facts.append(Fact("minimum_cgpa", value, doc_id, level, "policy"))
                    break

    if not any(f.key == "cgpa" for f in facts) and "policy" not in doc_type:
        match = re.search(r"(?:student\s*)?(?:has\s*)?(?:a\s*)?cgpa\s*(?:of|is)?\s*(\d+(?:\.\d+)?)", text, re.I)
        if match and not any(term in lower for term in ("minimum", "requires", "threshold")):
            value = _number(match.group(1))
            if value is not None:
                facts.append(Fact("cgpa", value, doc_id, level, "student"))

    if not any(f.key == "active_backlogs" for f in facts) and "policy" not in doc_type:
        if re.search(r"\b(no|zero|without)\s+(?:active\s+)?backlogs?\b", text, re.I):
            facts.append(Fact("active_backlogs", 0, doc_id, level, "student"))
        else:
            match = re.search(r"(\d+)\s+(?:active\s+)?backlogs?", text, re.I)
            if match:
                facts.append(Fact("active_backlogs", int(match.group(1)), doc_id, level, "student"))
    return facts


def select_fact(facts: list[Fact], key: str) -> tuple[Fact | None, bool]:
    candidates = [fact for fact in facts if fact.key == key]
    if not candidates:
        return None, False
    highest = max(f.authority for f in candidates)
    authoritative = [f for f in candidates if f.authority == highest]
    values = {f.value for f in authoritative}
    if len(values) > 1:
        return None, True
    return authoritative[-1], False


def analyze(request: dict[str, Any]) -> dict[str, Any]:
    documents = request.get("documents")
    if not isinstance(documents, list) or not documents:
        raise ValueError("At least one document is required")
    if any(not isinstance(doc, dict) for doc in documents):
        raise ValueError("Every document must be an object")
    ids = [document_id(doc) for doc in documents]
    if any(not item for item in ids) or len(ids) != len(set(ids)):
        raise ValueError("Documents must have unique, non-empty IDs")

    facts = [fact for doc in documents for fact in extract_facts(doc)]
    policy, policy_conflict = select_fact(facts, "minimum_cgpa")
    cgpa, cgpa_conflict = select_fact(facts, "cgpa")
    backlogs, backlog_conflict = select_fact(facts, "active_backlogs")
    conflict = policy_conflict or cgpa_conflict or backlog_conflict

    selected: list[Fact] = []
    decision = "insufficient_info"
    if not conflict:
        selected = [fact for fact in (policy, cgpa, backlogs) if fact is not None]
        if policy and cgpa and backlogs:
            decision = "eligible" if cgpa.value >= policy.value and backlogs.value == 0 else "ineligible"

    evidence: list[str] = []
    for key in ("minimum_cgpa", "cgpa", "active_backlogs"):
        candidates = [fact for fact in facts if fact.key == key]
        if not candidates:
            continue
        highest = max(fact.authority for fact in candidates)
        for fact in candidates:
            if fact.authority == highest and fact.document_id not in evidence:
                evidence.append(fact.document_id)
    return {"case_id": str(request.get("case_id", "")), "decision": decision, "evidence": evidence[:5]}
