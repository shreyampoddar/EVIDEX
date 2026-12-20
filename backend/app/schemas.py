from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator


class ContextWarRequest(BaseModel):
    model_config = ConfigDict(extra="allow")
    case_id: str = Field(min_length=1)
    question: str = Field(min_length=1)
    documents: list[dict[str, Any]] = Field(min_length=1)

    @field_validator("case_id", "question")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be blank")
        return value


class ContextWarResponse(BaseModel):
    case_id: str
    decision: Literal["eligible", "ineligible", "insufficient_info"]
    evidence: list[str] = Field(max_length=5)
