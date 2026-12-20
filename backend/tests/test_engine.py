import pytest
from app.engine import analyze


def payload(docs):
    return {"case_id": "TEST-1", "question": "Is the student eligible?", "documents": docs}


def policy():
    return {"id": "P1", "type": "final_policy", "content": "Final official placement policy: minimum CGPA 7.0 and zero active backlogs."}


def student(cgpa="7.5", backlog="no active backlogs"):
    return [
        {"id": "S1", "type": "student_record", "content": f"Student CGPA is {cgpa}."},
        {"id": "S2", "type": "student_record", "content": f"Student has {backlog}."},
    ]


def test_demo_uses_minimum_evidence_and_ignores_draft():
    docs = [policy(), {"id": "P2", "type": "draft_policy", "content": "Draft policy minimum CGPA 7.5."}, *student("7.2")]
    assert analyze(payload(docs)) == {"case_id": "TEST-1", "decision": "eligible", "evidence": ["P1", "S1", "S2"]}


def test_missing_backlog_is_insufficient_with_relevant_evidence():
    result = analyze(payload([policy(), student("7.5")[0]]))
    assert result["decision"] == "insufficient_info"
    assert result["evidence"] == ["P1", "S1"]


def test_active_backlog_is_ineligible():
    assert analyze(payload([policy(), *student("8.1", "1 active backlog")]))["decision"] == "ineligible"


def test_below_threshold_is_ineligible():
    assert analyze(payload([policy(), *student("6.9")]))["decision"] == "ineligible"


def test_missing_cgpa_is_insufficient():
    result = analyze(payload([policy(), {"id": "S2", "type": "student_record", "content": "Student has no active backlogs."}]))
    assert result["decision"] == "insufficient_info"
    assert result["evidence"] == ["P1", "S2"]


def test_same_authority_conflict_is_insufficient():
    docs = [policy(), {"id": "S1", "type": "official_student_record", "content": "Student CGPA is 7.2."}, {"id": "S2", "type": "official_student_record", "content": "Student CGPA is 6.8."}, {"id": "S3", "type": "student_record", "content": "Student has no active backlogs."}]
    result = analyze(payload(docs))
    assert result["decision"] == "insufficient_info"
    assert result["evidence"] == ["P1", "S1", "S2", "S3"]


def test_final_policy_wins_over_draft_even_if_draft_is_later_in_list():
    docs = [{"id": "P1", "type": "final_policy", "content": "Final policy minimum CGPA 7.0."}, {"id": "P2", "type": "draft_policy", "content": "Draft policy minimum CGPA 8.0."}, *student("7.5")]
    assert analyze(payload(docs))["decision"] == "eligible"


def test_structured_facts_are_supported():
    docs = [{"id": "P1", "type": "final_policy", "data": {"minimum_cgpa": 7.0}}, {"id": "S1", "type": "student_record", "data": {"cgpa": 8.0}}, {"id": "S2", "type": "student_record", "data": {"active_backlogs": 0}}]
    assert analyze(payload(docs))["decision"] == "eligible"


def test_no_unrelated_document_is_returned_as_evidence():
    result = analyze(payload([{"id": "X1", "type": "notice", "content": "Campus event on Friday."}]))
    assert result["decision"] == "insufficient_info"
    assert result["evidence"] == []


def test_duplicate_ids_rejected():
    with pytest.raises(ValueError, match="unique"):
        analyze(payload([{"id": "D1"}, {"id": "D1"}]))


def test_blank_ids_rejected():
    with pytest.raises(ValueError, match="unique"):
        analyze(payload([{"id": " "}]))


def test_non_object_document_rejected():
    with pytest.raises(ValueError, match="object"):
        analyze(payload(["not a document"]))


def test_invalid_cgpa_is_not_used():
    docs = [policy(), {"id": "S1", "type": "student_record", "data": {"cgpa": 12}}, {"id": "S2", "type": "student_record", "content": "Student has no active backlogs."}]
    assert analyze(payload(docs))["decision"] == "insufficient_info"


def test_multiple_documents_for_same_fact_do_not_expand_evidence_when_lower_authority():
    docs = [policy(), {"id": "S0", "type": "student_record", "content": "Student CGPA is 6.0."}, {"id": "S1", "type": "official_student_record", "content": "Official student CGPA is 7.5."}, {"id": "S2", "type": "student_record", "content": "Student has no active backlogs."}]
    result = analyze(payload(docs))
    assert result["decision"] == "eligible"
    assert result["evidence"] == ["P1", "S1", "S2"]


def test_empty_documents_rejected():
    with pytest.raises(ValueError, match="At least one"):
        analyze(payload([]))


def test_evidence_ids_are_unique_and_maximum_five():
    result = analyze(payload([policy(), *student()]))
    assert len(result["evidence"]) <= 5
    assert len(result["evidence"]) == len(set(result["evidence"]))
