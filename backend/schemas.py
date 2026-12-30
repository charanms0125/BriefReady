"""Pydantic models for BriefReady API requests, Gemini payloads, and validated responses."""

from __future__ import annotations

from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator

MIN_REQUEST_LENGTH = 10
MAX_REQUEST_LENGTH = 5000

RequirementCategory = Literal[
    "objective",
    "deliverable",
    "feature",
    "constraint",
    "deadline",
    "dependency",
    "responsibility",
    "content",
    "expectation",
    "exclusion",
]

RequirementStatus = Literal["confirmed", "unclear"]
ClarificationPriority = Literal["P1", "P2", "P3"]
PriorityLabel = Literal["Essential", "Important", "Optional"]
ChecklistStatus = Literal["Pending", "In Progress", "Completed"]
MatchType = Literal["exact", "normalized", "unverified"]
ConflictSource = Literal["ai", "deterministic", "both"]


class AnalyzeRequest(BaseModel):
    """Incoming client project request payload."""

    request_text: str = Field(
        ...,
        description="Unstructured client project request text (10 to 5,000 characters).",
    )

    @field_validator("request_text")
    @classmethod
    def validate_request_text(cls, value: str) -> str:
        # Never strip or alter the stored original request; validate trimmed length separately.
        if not value or not value.strip():
            raise ValueError("Project request cannot be empty. Please paste a client request.")
        trimmed_len = len(value.strip())
        if trimmed_len < MIN_REQUEST_LENGTH:
            raise ValueError(
                f"Project request is too short ({trimmed_len} characters). "
                f"Please enter at least {MIN_REQUEST_LENGTH} characters."
            )
        if len(value) > MAX_REQUEST_LENGTH:
            raise ValueError(
                f"Project request exceeds the maximum length of {MAX_REQUEST_LENGTH} characters "
                f"(received {len(value)} characters)."
            )
        return value


# ---------------------------------------------------------------------------
# Gemini Structured Output Schema (kept flat and strict for reliable JSON)
# ---------------------------------------------------------------------------


class AICandidateRequirement(BaseModel):
    """Single candidate requirement extracted directly from the client request."""

    requirement_text: str = Field(
        description="Clear, concise statement of the candidate requirement without inventing details."
    )
    category: RequirementCategory = Field(
        description="Category matching the nature of the requirement."
    )
    proposed_status: RequirementStatus = Field(
        description="'confirmed' only if explicitly stated and specific; 'unclear' if vague, subjective, tentative, conditional, or ambiguous."
    )
    source_quote: str = Field(
        description="Exact verbatim substring copied character-for-character from the client request supporting this finding."
    )
    explanation: str = Field(
        description="Brief factual explanation of why this statement was extracted and classified this way."
    )
    unclear_reason: Optional[str] = Field(
        default=None,
        description="If unclear, why the phrasing is ambiguous, subjective, tentative, or insufficient.",
    )
    what_needs_clarification: Optional[str] = Field(
        default=None,
        description="If unclear, the specific detail that must be clarified with the client.",
    )
    suggested_question: Optional[str] = Field(
        default=None,
        description="If unclear, a direct client-friendly clarification question.",
    )
    is_negation: bool = Field(
        default=False,
        description="True if this statement explicitly excludes or forbids something (e.g., 'No online ordering').",
    )
    is_tentative: bool = Field(
        default=False,
        description="True if this statement uses tentative or conditional phrasing (e.g., 'maybe', 'if possible').",
    )
    is_deliverable_candidate: bool = Field(
        default=False,
        description="True if this confirmed non-exclusion item represents an actionable deliverable or buildable feature.",
    )
    deliverable_title: Optional[str] = Field(
        default=None,
        description="Short actionable deliverable name when is_deliverable_candidate is true.",
    )


class AIConflictItem(BaseModel):
    """Contradictory statements detected inside the client request."""

    summary: str = Field(description="Short title describing the contradiction.")
    statement_a_quote: str = Field(
        description="Exact verbatim substring from the client request for the first statement."
    )
    statement_b_quote: str = Field(
        description="Exact verbatim substring from the client request for the conflicting statement."
    )
    explanation: str = Field(
        description="Explanation of why these two statements conflict without choosing one."
    )
    clarification_question: str = Field(
        description="Direct question asking the client to resolve the contradiction."
    )


class AIMissingItem(BaseModel):
    """Domain-relevant missing project information."""

    topic: str = Field(description="Short label for the missing information item.")
    decision_area: str = Field(
        description="Planning decision area (e.g., project_purpose, target_users, pages, features, content, deadline, responsibilities, definition_of_done, budget, hosting, domain, or another domain-specific area)."
    )
    reason_relevant: str = Field(
        description="Why this missing item is specifically relevant to this project request."
    )
    why_it_matters: str = Field(
        description="Impact on scope, estimate, design, or implementation if left unanswered."
    )
    priority: ClarificationPriority = Field(
        description="P1 (Essential), P2 (Important), or P3 (Optional)."
    )
    suggested_question: str = Field(
        description="Specific, professional clarification question for the client."
    )


class AIClarificationQuestion(BaseModel):
    """Prioritised clarification question generated by Gemini."""

    question: str = Field(description="Professional, client-ready clarification question.")
    priority: ClarificationPriority = Field(
        description="P1 (Essential), P2 (Important), or P3 (Optional)."
    )
    why_it_matters: str = Field(
        description="Why getting an answer to this question matters."
    )
    linked_topic: str = Field(
        description="Short topic name linking this question to an unclear, missing, or conflicting item."
    )
    linked_quote: Optional[str] = Field(
        default=None,
        description="Exact verbatim quote from the request if linked to an unclear or conflicting statement.",
    )


class GeminiAnalysisPayload(BaseModel):
    """Complete structured JSON payload requested from Gemini."""

    project_title: str = Field(
        description="Concise factual title grounded strictly in the client request."
    )
    project_domain: str = Field(
        description="General project type (e.g., website, mobile_app, web_app, software_tool, event, hardware, marketing, research, other)."
    )
    project_overview: str = Field(
        description="Factual 1-3 sentence summary strictly grounded in what the client actually wrote. Never invent details."
    )
    project_objective: str = Field(
        description="Explicitly stated objective, or exact text 'To be confirmed' if not stated."
    )
    candidate_requirements: List[AICandidateRequirement] = Field(default_factory=list)
    conflicts: List[AIConflictItem] = Field(default_factory=list)
    missing_requirements: List[AIMissingItem] = Field(default_factory=list)
    clarification_questions: List[AIClarificationQuestion] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Validated Backend Response Models
# ---------------------------------------------------------------------------


class ValidatedRequirement(BaseModel):
    """Requirement finding after independent backend evidence and rule verification."""

    id: str
    requirement_text: str
    category: RequirementCategory
    status: RequirementStatus
    original_status_from_ai: RequirementStatus
    source_quote: str
    quote_verified: bool
    match_type: MatchType
    start_index: Optional[int] = None
    end_index: Optional[int] = None
    explanation: str
    needs_review: bool = False
    review_reasons: List[str] = Field(default_factory=list)
    is_negation: bool = False
    is_tentative: bool = False
    vague_terms_found: List[str] = Field(default_factory=list)
    unclear_reason: Optional[str] = None
    what_needs_clarification: Optional[str] = None
    suggested_question: Optional[str] = None
    related_conflict_ids: List[str] = Field(default_factory=list)


class MissingRequirement(BaseModel):
    """Domain-relevant missing requirement always labeled 'To be confirmed'."""

    id: str
    topic: str
    decision_area: str
    status: Literal["missing"] = "missing"
    value: Literal["To be confirmed"] = "To be confirmed"
    reason_relevant: str
    why_it_matters: str
    priority: ClarificationPriority
    suggested_question: str


class ConflictFinding(BaseModel):
    """Flagged contradiction between two client statements."""

    id: str
    summary: str
    statement_a_quote: str
    statement_a_start: Optional[int] = None
    statement_a_end: Optional[int] = None
    statement_b_quote: str
    statement_b_start: Optional[int] = None
    statement_b_end: Optional[int] = None
    quotes_verified: bool
    source: ConflictSource
    explanation: str
    clarification_question: str
    severity: Literal["high", "medium"] = "high"


class ClarificationQuestion(BaseModel):
    """Deduplicated, prioritised clarification question linked to validated findings."""

    id: str
    priority: ClarificationPriority
    priority_label: PriorityLabel
    question: str
    why_it_matters: str
    linked_finding_ids: List[str] = Field(default_factory=list)
    linked_finding_type: Literal["unclear", "missing", "conflict"]
    linked_topic: str
    source_quote: Optional[str] = None


class DeliverableItem(BaseModel):
    """Actionable deliverable derived strictly from validated Confirmed requirements."""

    id: str
    deliverable: str
    related_requirement_id: str
    description: str
    source_quote: str
    status: ChecklistStatus = "Pending"
    needs_clarification: bool = False
    clarification_note: Optional[str] = None


class RejectedFinding(BaseModel):
    """AI finding rejected because its source quotation could not be verified."""

    requirement_text: str
    proposed_status: RequirementStatus
    unverified_quote: str
    reason: str


class ValidationNotice(BaseModel):
    """Transparent audit notice for backend enforcement actions."""

    code: str
    severity: Literal["info", "warning"]
    message: str
    related_id: Optional[str] = None


class ProjectBrief(BaseModel):
    """Editable 15-section structured project brief grounded strictly in validated findings."""

    project_title: str
    project_overview: str
    project_objective: str
    confirmed_scope: str
    confirmed_requirements: List[str]
    unclear_requirements: List[str]
    missing_information: List[str]
    functional_requirements: List[str]
    deliverables: List[str]
    constraints: List[str]
    responsibilities: List[str]
    acceptance_criteria: List[str]
    clarification_questions: List[str]
    scope_exclusions: List[str]
    pending_decisions: List[str]
    section_status: Dict[str, Literal["grounded", "tbc"]] = Field(default_factory=dict)


class SummaryMetrics(BaseModel):
    """Counts summarizing the validated analysis result."""

    confirmed_count: int
    unclear_count: int
    missing_count: int
    exclusion_count: int
    conflict_count: int
    questions_count: int
    p1_count: int
    p2_count: int
    p3_count: int
    deliverables_count: int
    reclassified_count: int
    rejected_unverified_count: int
    human_review_required_count: int


class AnalysisResponse(BaseModel):
    """Full validated API response returned by POST /analyze."""

    analysis_id: str
    analyzed_at: str
    model_used: str
    original_request: str
    character_count: int
    project_domain: str
    summary_metrics: SummaryMetrics
    confirmed_requirements: List[ValidatedRequirement]
    unclear_requirements: List[ValidatedRequirement]
    missing_requirements: List[MissingRequirement]
    conflicts: List[ConflictFinding]
    exclusions: List[ValidatedRequirement]
    clarification_questions: List[ClarificationQuestion]
    deliverables_checklist: List[DeliverableItem]
    project_brief: ProjectBrief
    validation_notices: List[ValidationNotice]
    rejected_findings: List[RejectedFinding]
    disclaimer: str = (
        "Human review remains essential. A verified quotation confirms the wording exists "
        "in the original request, not that the AI interpretation is complete or error-free."
    )


class HealthResponse(BaseModel):
    """Lightweight backend liveness response (independent of Gemini AI status)."""

    status: Literal["ok"] = "ok"


AIHealthStatus = Literal["configured", "not_configured", "unavailable", "error"]


class AIHealthResponse(BaseModel):
    """Safe Gemini AI readiness response (never exposes the API key)."""

    status: AIHealthStatus
    configured: bool
    verified: bool = False
    model: str
    error_code: Optional[str] = None
    message: str
