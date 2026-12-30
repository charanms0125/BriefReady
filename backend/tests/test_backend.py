"""Automated backend test suite for BriefReady.

Covers input validation, quote matching, unsupported Confirmed rejection, negation handling,
conflict detection, vague/tentative demotion, deliverables checklist generation, schema validation,
and mocked API error handling (invalid AI JSON, service failure, timeout, missing API key).
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import analyzer
import main as api_main
from schemas import (
    AICandidateRequirement,
    AIClarificationQuestion,
    AIConflictItem,
    AIMissingItem,
    GeminiAnalysisPayload,
)
from validator import (
    detect_negation,
    detect_tentative_markers,
    detect_vague_terms,
    validate_and_build_response,
    verify_source_quote,
)

BAKERY_REQUEST = (
    "Build a modern website for my bakery. Include a menu page and an enquiry form. "
    "It should be simple and user-friendly. I need it ASAP."
)

client = TestClient(api_main.app)


def _sample_bakery_payload() -> GeminiAnalysisPayload:
    return GeminiAnalysisPayload(
        project_title="Bakery Website",
        project_domain="website",
        project_overview="Build a website for a bakery with a menu page and enquiry form.",
        project_objective="To be confirmed",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Build a website for a bakery.",
                category="deliverable",
                proposed_status="confirmed",
                source_quote="Build a modern website for my bakery.",
                explanation="Explicitly requests a bakery website.",
                is_deliverable_candidate=True,
                deliverable_title="Bakery website",
            ),
            AICandidateRequirement(
                requirement_text="Include a menu page.",
                category="feature",
                proposed_status="confirmed",
                source_quote="Include a menu page",
                explanation="Explicitly requests a menu page.",
                is_deliverable_candidate=True,
                deliverable_title="Menu page",
            ),
            AICandidateRequirement(
                requirement_text="Include an enquiry form.",
                category="feature",
                proposed_status="confirmed",
                source_quote="an enquiry form.",
                explanation="Explicitly requests an enquiry form.",
                is_deliverable_candidate=True,
                deliverable_title="Enquiry form",
            ),
            AICandidateRequirement(
                requirement_text="Modern visual design.",
                category="expectation",
                proposed_status="unclear",
                source_quote="modern",
                explanation="'Modern' is subjective and needs visual references.",
                unclear_reason="Subjective visual style term.",
                what_needs_clarification="What visual style is expected?",
                suggested_question="What visual style or example sites represent 'modern' for your bakery?",
            ),
            AICandidateRequirement(
                requirement_text="Simple design and experience.",
                category="expectation",
                proposed_status="unclear",
                source_quote="simple",
                explanation="'Simple' can refer to layout, features, or maintenance.",
                unclear_reason="Subjective simplicity term.",
                what_needs_clarification="What does simple mean in design or functionality?",
                suggested_question="What does 'simple' mean for you in terms of layout or features?",
            ),
            AICandidateRequirement(
                requirement_text="User-friendly experience.",
                category="expectation",
                proposed_status="unclear",
                source_quote="user-friendly",
                explanation="'User-friendly' lacks concrete usability criteria.",
                unclear_reason="Subjective usability term.",
                what_needs_clarification="What usability expectations should be followed?",
                suggested_question="Which usability needs matter most (e.g., mobile support, accessibility)?",
            ),
            AICandidateRequirement(
                requirement_text="Urgent delivery timeline.",
                category="deadline",
                proposed_status="unclear",
                source_quote="ASAP",
                explanation="'ASAP' does not specify an actual deadline date.",
                unclear_reason="Urgency wording without a target date.",
                what_needs_clarification="What is the actual deadline?",
                suggested_question="What is your target launch date?",
            ),
        ],
        conflicts=[],
        missing_requirements=[
            AIMissingItem(
                topic="Menu content and prices",
                decision_area="content",
                reason_relevant="A menu page needs actual products and pricing.",
                why_it_matters="Affects layout and content entry effort.",
                priority="P2",
                suggested_question="Will you provide the menu items, descriptions, and prices?",
            ),
            AIMissingItem(
                topic="Enquiry form fields",
                decision_area="features",
                reason_relevant="An enquiry form requires defined input fields.",
                why_it_matters="Determines form validation and design.",
                priority="P2",
                suggested_question="Which fields should the enquiry form collect?",
            ),
            AIMissingItem(
                topic="Enquiry recipient",
                decision_area="responsibilities",
                reason_relevant="Submitted enquiries need a destination.",
                why_it_matters="Required to wire form delivery properly.",
                priority="P1",
                suggested_question="Where should submitted enquiries be sent (e.g., email address)?",
            ),
            AIMissingItem(
                topic="Hosting requirements",
                decision_area="hosting",
                reason_relevant="The website needs a hosting environment to launch.",
                why_it_matters="Impacts deployment setup and ongoing cost.",
                priority="P2",
                suggested_question="Do you already have hosting and a domain name?",
            ),
            AIMissingItem(
                topic="Acceptance criteria",
                decision_area="definition_of_done",
                reason_relevant="Defines when the website is ready for sign-off.",
                why_it_matters="Prevents misunderstandings at delivery.",
                priority="P1",
                suggested_question="What criteria confirm the website is ready to launch?",
            ),
        ],
        clarification_questions=[
            AIClarificationQuestion(
                question="What is your target launch date?",
                priority="P1",
                why_it_matters="A concrete deadline is required to schedule and scope the project.",
                linked_topic="Urgent delivery timeline",
                linked_quote="ASAP",
            ),
        ],
    )


# ---------------------------------------------------------------------------
# 1. Meta & Input Validation Tests
# ---------------------------------------------------------------------------


def test_root_and_health_endpoints() -> None:
    root_res = client.get("/")
    assert root_res.status_code == 200
    body = root_res.json()
    assert body["name"] == "BriefReady API"
    assert body["developer"] == "Charan M S"
    assert body["endpoints"]["ai_health"] == "/health/ai"

    # /health must return exact {"status": "ok"} independent of Gemini configuration.
    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json() == {"status": "ok"}


def test_health_independent_of_gemini_and_ai_readiness_endpoint(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    # Backend liveness MUST remain HTTP 200 OK even with no API key!
    h_res = client.get("/health")
    assert h_res.status_code == 200
    assert h_res.json() == {"status": "ok"}

    ai_missing = client.get("/health/ai")
    assert ai_missing.status_code == 200
    data = ai_missing.json()
    assert data["status"] == "not_configured"
    assert data["configured"] is False
    assert data["error_code"] == "MISSING_API_KEY"

    secret_val = "TEST_KEY_SHOULD_NOT_LEAK_999"
    monkeypatch.setenv("GEMINI_API_KEY", secret_val)
    ai_cfg = client.get("/health/ai")
    assert ai_cfg.status_code == 200
    cfg_data = ai_cfg.json()
    assert cfg_data["status"] == "configured"
    assert cfg_data["configured"] is True
    assert cfg_data["verified"] is False
    assert secret_val not in ai_cfg.text


def test_health_ai_verify_metadata_error_and_success(monkeypatch: pytest.MonkeyPatch) -> None:
    from google import genai

    secret_val = "TEST_VERIFY_KEY_777"
    monkeypatch.setenv("GEMINI_API_KEY", secret_val)

    class _OkModels:
        def get(self, model: str):
            return {"name": f"models/{model}"}

    class _OkClient:
        def __init__(self, **_kwargs):
            self.models = _OkModels()

    monkeypatch.setattr(genai, "Client", _OkClient)
    ok_res = client.get("/health/ai?verify=true")
    assert ok_res.status_code == 200
    assert ok_res.json()["status"] == "configured"
    assert ok_res.json()["verified"] is True
    assert secret_val not in ok_res.text

    fake_auth = _make_fake_genai_error(400, "API key not valid", "INVALID_ARGUMENT")

    class _FailModels:
        def get(self, model: str):
            raise fake_auth

    class _FailClient:
        def __init__(self, **_kwargs):
            self.models = _FailModels()

    monkeypatch.setattr(genai, "Client", _FailClient)
    err_res = client.get("/health/ai?verify=true")
    assert err_res.status_code == 200
    assert err_res.json()["status"] == "error"
    assert err_res.json()["error_code"] == "AI_AUTH_FAILED"
    assert secret_val not in err_res.text


def test_cors_allows_alternate_dev_port() -> None:
    res = client.get("/health", headers={"Origin": "http://localhost:5174"})
    assert res.status_code == 200
    assert res.headers.get("access-control-allow-origin") == "http://localhost:5174"


def test_api_prefix_routes_match_root_routes() -> None:
    # Vercel Services forwards /api/* directly to FastAPI; verify dual-mounted routes.
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/health/ai").status_code == 200
    assert client.post("/api/analyze", json={"request_text": "short"}).status_code == 422


@pytest.mark.parametrize("bad_input", ["", "   ", "\n\t  ", "too short", "123456789"])
def test_input_validation_rejects_empty_and_short(bad_input: str) -> None:
    res = client.post("/analyze", json={"request_text": bad_input})
    assert res.status_code == 422
    assert res.json()["error_code"] == "VALIDATION_ERROR"


def test_input_validation_rejects_over_5000_chars() -> None:
    long_text = "a" * 5001
    res = client.post("/analyze", json={"request_text": long_text})
    assert res.status_code == 422
    assert "5000" in res.json()["detail"]


def test_input_validation_allows_exact_5000_chars(monkeypatch: pytest.MonkeyPatch) -> None:
    exact_5000 = "Build a scheduling app for local clinics. " * 119 + "X" * 2
    assert len(exact_5000) == 5000

    async def fake_analyze(original_request: str):
        payload = GeminiAnalysisPayload(
            project_title="Clinic Scheduling App",
            project_domain="web_app",
            project_overview="Build a scheduling app for local clinics.",
            project_objective="To be confirmed",
            candidate_requirements=[
                AICandidateRequirement(
                    requirement_text="Build a scheduling app for local clinics.",
                    category="deliverable",
                    proposed_status="confirmed",
                    source_quote="Build a scheduling app for local clinics.",
                    explanation="Explicitly stated.",
                    is_deliverable_candidate=True,
                    deliverable_title="Clinic scheduling app",
                )
            ],
        )
        return validate_and_build_response(original_request, payload, "mock-model")

    monkeypatch.setattr(api_main, "analyze_request", fake_analyze)
    res = client.post("/analyze", json={"request_text": exact_5000})
    assert res.status_code == 200
    assert res.json()["character_count"] == 5000
    assert res.json()["original_request"] == exact_5000


# ---------------------------------------------------------------------------
# 2. Quote Matching & Unsupported Confirmed Rejection Tests
# ---------------------------------------------------------------------------


def test_quote_matching_exact_and_normalized_whitespace_case() -> None:
    original = "Include   a   Menu\nPage and an Enquiry Form."
    exact = verify_source_quote(original, "Enquiry Form.")
    assert exact.verified is True
    assert exact.match_type == "exact"
    assert exact.matched_text == "Enquiry Form."
    assert exact.start_index == original.index("Enquiry Form.")

    normalized = verify_source_quote(original, "include a menu page")
    assert normalized.verified is True
    assert normalized.match_type == "normalized"
    # Preserves original unaltered casing and whitespace!
    assert normalized.matched_text == "Include   a   Menu\nPage"
    assert normalized.start_index == 0


def test_quote_matching_rejects_invented_or_empty_quote() -> None:
    original = "Build a website for my bakery."
    assert verify_source_quote(original, "Include online payments").verified is False
    assert verify_source_quote(original, "   ").verified is False
    assert verify_source_quote(original, "...").verified is False


def test_unsupported_confirmed_finding_is_rejected_not_shown_as_confirmed() -> None:
    original = "Build a website for my bakery with a menu page."
    payload = GeminiAnalysisPayload(
        project_title="Bakery Website",
        project_domain="website",
        project_overview="Build a website for a bakery.",
        project_objective="To be confirmed",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Include a menu page.",
                category="feature",
                proposed_status="confirmed",
                source_quote="a menu page",
                explanation="Explicitly mentioned.",
                is_deliverable_candidate=True,
                deliverable_title="Menu page",
            ),
            AICandidateRequirement(
                requirement_text="Integrate Stripe online payments.",
                category="feature",
                proposed_status="confirmed",
                source_quote="Integrate Stripe checkout for cakes",
                explanation="Hallucinated by AI.",
                is_deliverable_candidate=True,
                deliverable_title="Stripe checkout",
            ),
        ],
    )

    result = validate_and_build_response(original, payload, "mock-model")
    assert len(result.confirmed_requirements) == 1
    assert result.confirmed_requirements[0].requirement_text == "Include a menu page."
    assert len(result.rejected_findings) == 1
    assert "Stripe" in result.rejected_findings[0].requirement_text
    assert result.summary_metrics.rejected_unverified_count == 1
    # Hallucinated item must NOT appear in deliverables checklist or confirmed brief!
    assert all("Stripe" not in d.deliverable for d in result.deliverables_checklist)
    assert any(n.code == "UNVERIFIED_QUOTE_REJECTED" for n in result.validation_notices)


# ---------------------------------------------------------------------------
# 3. Negation, Tentative, Vague-Term & Conflict Detection Tests
# ---------------------------------------------------------------------------


def test_negation_and_exclusion_handling() -> None:
    assert detect_negation("No online ordering.") is True
    assert detect_negation("Do not include a payment gateway.") is True
    assert detect_negation("The website should not require login.") is True
    assert detect_negation("No later than Friday.") is False
    assert detect_negation("Include a menu page.") is False

    original = "Build a bakery menu website. No online ordering. Do not include a payment gateway. The website should not require login."
    payload = GeminiAnalysisPayload(
        project_title="Bakery Menu Website",
        project_domain="website",
        project_overview="Static bakery menu website with explicit exclusions.",
        project_objective="To be confirmed",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Build a bakery menu website.",
                category="deliverable",
                proposed_status="confirmed",
                source_quote="Build a bakery menu website.",
                explanation="Explicit deliverable.",
                is_deliverable_candidate=True,
                deliverable_title="Bakery menu website",
            ),
            AICandidateRequirement(
                requirement_text="No online ordering.",
                category="feature",  # Intentionally wrong AI category; backend must fix to exclusion!
                proposed_status="confirmed",
                source_quote="No online ordering.",
                explanation="Explicit exclusion.",
                is_negation=False,
                is_deliverable_candidate=True,
            ),
            AICandidateRequirement(
                requirement_text="Do not include a payment gateway.",
                category="exclusion",
                proposed_status="confirmed",
                source_quote="Do not include a payment gateway.",
                explanation="Explicit exclusion.",
                is_negation=True,
            ),
            AICandidateRequirement(
                requirement_text="No login required.",
                category="exclusion",
                proposed_status="confirmed",
                source_quote="The website should not require login.",
                explanation="Explicit exclusion.",
                is_negation=True,
            ),
        ],
    )

    result = validate_and_build_response(original, payload, "mock-model")
    assert len(result.exclusions) == 3
    assert result.summary_metrics.exclusion_count == 3
    # Exclusions must NEVER enter deliverables checklist!
    assert len(result.deliverables_checklist) == 1
    assert result.deliverables_checklist[0].deliverable == "Bakery menu website"
    assert len(result.project_brief.scope_exclusions) == 3


def test_tentative_and_vague_confirmed_findings_demoted_to_unclear() -> None:
    original = "Include a blog if possible. Make the header sleek. Maybe add dark mode later."
    assert "if possible" in detect_tentative_markers(original)
    assert "maybe" in detect_tentative_markers(original)
    vague_terms = [t for t, _, _ in detect_vague_terms(original)]
    assert "sleek" in vague_terms

    payload = GeminiAnalysisPayload(
        project_title="Tentative Scope Site",
        project_domain="website",
        project_overview="Website with tentative and vague requests.",
        project_objective="To be confirmed",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Include a blog.",
                category="feature",
                proposed_status="confirmed",
                source_quote="Include a blog if possible.",
                explanation="Mistakenly marked confirmed.",
                is_deliverable_candidate=True,
            ),
            AICandidateRequirement(
                requirement_text="Sleek header design.",
                category="expectation",
                proposed_status="confirmed",
                source_quote="Make the header sleek.",
                explanation="Mistakenly marked confirmed.",
            ),
            AICandidateRequirement(
                requirement_text="Dark mode.",
                category="feature",
                proposed_status="confirmed",
                source_quote="Maybe add dark mode later.",
                explanation="Mistakenly marked confirmed.",
                is_deliverable_candidate=True,
            ),
        ],
    )

    result = validate_and_build_response(original, payload, "mock-model")
    assert len(result.confirmed_requirements) == 0
    assert len(result.unclear_requirements) == 3
    assert result.summary_metrics.reclassified_count == 3
    assert len(result.deliverables_checklist) == 0


def test_conflict_detection_demotes_confirmed_and_generates_p1_question() -> None:
    original = (
        "Build a store website. The website must support online payments. "
        "Do not include any payment functionality."
    )
    # Intentionally send empty AI conflicts so deterministic detector must catch it!
    payload = GeminiAnalysisPayload(
        project_title="Store Website",
        project_domain="website",
        project_overview="Store website request with conflicting payment instructions.",
        project_objective="To be confirmed",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Build a store website.",
                category="deliverable",
                proposed_status="confirmed",
                source_quote="Build a store website.",
                explanation="Explicit deliverable.",
                is_deliverable_candidate=True,
                deliverable_title="Store website",
            ),
            AICandidateRequirement(
                requirement_text="Support online payments.",
                category="feature",
                proposed_status="confirmed",
                source_quote="The website must support online payments.",
                explanation="Explicitly stated but contradictory.",
                is_deliverable_candidate=True,
                deliverable_title="Online payments",
            ),
            AICandidateRequirement(
                requirement_text="Do not include payment functionality.",
                category="exclusion",
                proposed_status="confirmed",
                source_quote="Do not include any payment functionality.",
                explanation="Explicitly excluded but contradictory.",
                is_negation=True,
            ),
        ],
        conflicts=[],
    )

    result = validate_and_build_response(original, payload, "mock-model")
    assert len(result.conflicts) == 1
    assert result.conflicts[0].source == "deterministic"
    # Conflicting statements must NOT remain confirmed!
    assert len(result.confirmed_requirements) == 1
    assert result.confirmed_requirements[0].requirement_text == "Build a store website."
    assert len(result.unclear_requirements) == 2
    # Must generate a P1 question for the conflict!
    conflict_questions = [q for q in result.clarification_questions if q.linked_finding_type == "conflict"]
    assert len(conflict_questions) == 1
    assert conflict_questions[0].priority == "P1"


def test_ai_conflict_with_unverified_quote_is_ignored() -> None:
    original = "Build a simple brochure site for a dentist office."
    payload = GeminiAnalysisPayload(
        project_title="Dentist Brochure Site",
        project_domain="website",
        project_overview="Simple brochure site for a dentist office.",
        project_objective="To be confirmed",
        conflicts=[
            AIConflictItem(
                summary="Fake conflict",
                statement_a_quote="Include booking system",
                statement_b_quote="No booking system",
                explanation="Hallucinated conflict.",
                clarification_question="Booking or not?",
            )
        ],
    )
    result = validate_and_build_response(original, payload, "mock-model")
    assert len(result.conflicts) == 0
    assert any(n.code == "CONFLICT_QUOTE_UNVERIFIED" for n in result.validation_notices)


# ---------------------------------------------------------------------------
# 4. Deliverables Checklist, Bakery Scenario, Unusual Project & Missing Check
# ---------------------------------------------------------------------------


def test_bakery_scenario_end_to_end_and_deliverables_linking() -> None:
    payload = _sample_bakery_payload()
    result = validate_and_build_response(BAKERY_REQUEST, payload, "mock-model")

    assert result.original_request == BAKERY_REQUEST
    # "Build a modern website for my bakery." contains "modern" (vague) — make sure
    # bakery website stays review-flagged or check behavior cleanly:
    assert result.summary_metrics.unclear_count >= 4
    unclear_quotes = {u.source_quote.lower() for u in result.unclear_requirements}
    for term in ("simple", "user-friendly", "asap", "modern"):
        assert any(term in q for q in unclear_quotes)

    # Checklist must link strictly to confirmed requirement IDs.
    confirmed_ids = {r.id for r in result.confirmed_requirements}
    assert len(result.deliverables_checklist) >= 2
    for item in result.deliverables_checklist:
        assert item.related_requirement_id in confirmed_ids
        assert item.status == "Pending"

    # Menu page deliverable should flag clarification due to missing "Menu content and prices".
    menu_item = next(d for d in result.deliverables_checklist if "menu" in d.deliverable.lower())
    assert menu_item.needs_clarification is True
    assert "Menu content" in (menu_item.clarification_note or "")

    # Questions must be sorted P1 -> P2 -> P3 with no duplicates.
    priority_rank = {"P1": 0, "P2": 1, "P3": 2}
    ranks = [priority_rank[q.priority] for q in result.clarification_questions]
    assert ranks == sorted(ranks)

    # All 15 project brief sections exist and missing items say "To be confirmed".
    assert result.project_brief.project_title == "Bakery Website"
    assert all("To be confirmed" in line for line in result.project_brief.missing_information)
    assert result.project_brief.acceptance_criteria == ["To be confirmed"]
    assert result.project_brief.responsibilities == ["To be confirmed"]


def test_unusual_non_website_project_has_no_forced_website_gaps() -> None:
    original = "Organize a one-day outdoor community photography walk in Bengaluru with 20 participants."
    payload = GeminiAnalysisPayload(
        project_title="Community Photography Walk",
        project_domain="event",
        project_overview="A one-day outdoor community photography walk for 20 participants.",
        project_objective="To be confirmed",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Organize a one-day outdoor photography walk for 20 participants in Bengaluru.",
                category="deliverable",
                proposed_status="confirmed",
                source_quote="one-day outdoor community photography walk in Bengaluru with 20 participants",
                explanation="Explicit event scope and participant count.",
                is_deliverable_candidate=True,
                deliverable_title="Photography walk event plan",
            )
        ],
        missing_requirements=[
            AIMissingItem(
                topic="Event date and start time",
                decision_area="deadline",
                reason_relevant="Event scheduling requires a specific date.",
                why_it_matters="Participants and permits depend on the date.",
                priority="P1",
                suggested_question="Which date and start time are planned for the walk?",
            )
        ],
    )
    result = validate_and_build_response(original, payload, "mock-model")
    assert result.project_domain == "event"
    assert all("hosting" not in m.topic.lower() for m in result.missing_requirements)
    assert all("number of pages" not in m.topic.lower() for m in result.missing_requirements)


def test_confirmed_deadline_filters_redundant_missing_deadline() -> None:
    original = "Design a product flyer and deliver it by March 15, 2027."
    payload = GeminiAnalysisPayload(
        project_title="Product Flyer",
        project_domain="marketing",
        project_overview="Design a product flyer due March 15, 2027.",
        project_objective="To be confirmed",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Design a product flyer.",
                category="deliverable",
                proposed_status="confirmed",
                source_quote="Design a product flyer",
                explanation="Explicit deliverable.",
                is_deliverable_candidate=True,
                deliverable_title="Product flyer",
            ),
            AICandidateRequirement(
                requirement_text="Deliver by March 15, 2027.",
                category="deadline",
                proposed_status="confirmed",
                source_quote="deliver it by March 15, 2027.",
                explanation="Specific target deadline.",
            ),
        ],
        missing_requirements=[
            AIMissingItem(
                topic="Deadline",
                decision_area="deadline",
                reason_relevant="Redundant deadline item.",
                why_it_matters="Already specified.",
                priority="P1",
                suggested_question="When is the deadline?",
            )
        ],
    )
    result = validate_and_build_response(original, payload, "mock-model")
    assert len(result.missing_requirements) == 0


def test_very_short_vague_request_auto_detects_vague_terms() -> None:
    original = "Need a nice modern app quickly."
    payload = GeminiAnalysisPayload(
        project_title="Mobile/Software App",
        project_domain="software_tool",
        project_overview="Client requested an app quickly with vague quality terms.",
        project_objective="To be confirmed",
        candidate_requirements=[],
        missing_requirements=[
            AIMissingItem(
                topic="Target users and platform",
                decision_area="target_users",
                reason_relevant="No platform or user group is specified.",
                why_it_matters="Essential before estimating scope.",
                priority="P1",
                suggested_question="Who will use the app and which platform(s) should it support?",
            )
        ],
    )
    result = validate_and_build_response(original, payload, "mock-model")
    # Even with empty AI candidate_requirements, deterministic safety net flags 'modern' & 'quickly'.
    quotes = {u.source_quote.lower() for u in result.unclear_requirements}
    assert "modern" in quotes
    assert "quickly" in quotes
    assert len(result.confirmed_requirements) == 0
    assert len(result.deliverables_checklist) == 0


def test_detailed_project_request_with_mixed_certainty() -> None:
    original = (
        "Build a portfolio website for an architect with Home, Projects, and Contact pages. "
        "Include a downloadable PDF resume. Launch by September 30, 2027. "
        "No blog needed. Maybe add client testimonials later. Make it sleek."
    )
    payload = GeminiAnalysisPayload(
        project_title="Architect Portfolio Website",
        project_domain="website",
        project_overview="Portfolio site with Home, Projects, Contact pages and downloadable PDF resume.",
        project_objective="Showcase architectural work online.",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Include Home, Projects, and Contact pages.",
                category="feature",
                proposed_status="confirmed",
                source_quote="Home, Projects, and Contact pages.",
                explanation="Explicit page list.",
                is_deliverable_candidate=True,
                deliverable_title="Home, Projects, and Contact pages",
            ),
            AICandidateRequirement(
                requirement_text="Include a downloadable PDF resume.",
                category="feature",
                proposed_status="confirmed",
                source_quote="Include a downloadable PDF resume.",
                explanation="Explicit feature.",
                is_deliverable_candidate=True,
                deliverable_title="Downloadable PDF resume",
            ),
            AICandidateRequirement(
                requirement_text="Launch by September 30, 2027.",
                category="deadline",
                proposed_status="confirmed",
                source_quote="Launch by September 30, 2027.",
                explanation="Explicit calendar date.",
            ),
            AICandidateRequirement(
                requirement_text="No blog needed.",
                category="exclusion",
                proposed_status="confirmed",
                source_quote="No blog needed.",
                explanation="Explicit exclusion.",
                is_negation=True,
            ),
            AICandidateRequirement(
                requirement_text="Client testimonials section.",
                category="feature",
                proposed_status="confirmed",  # Validator must demote tentative wording!
                source_quote="Maybe add client testimonials later.",
                explanation="Tentative wording.",
                is_deliverable_candidate=True,
            ),
            AICandidateRequirement(
                requirement_text="Sleek visual design.",
                category="expectation",
                proposed_status="unclear",
                source_quote="sleek",
                explanation="Subjective aesthetic expectation.",
                unclear_reason="Subjective design term.",
                what_needs_clarification="Design references and visual direction.",
                suggested_question="Which example portfolios represent the sleek look you want?",
            ),
        ],
        missing_requirements=[
            AIMissingItem(
                topic="Deadline",
                decision_area="deadline",
                reason_relevant="Should be filtered out because September 30, 2027 is confirmed.",
                why_it_matters="Redundant check.",
                priority="P1",
                suggested_question="When do you want to launch?",
            ),
            AIMissingItem(
                topic="Project photos and bio content",
                decision_area="content",
                reason_relevant="Projects page needs architect photos and copy.",
                why_it_matters="Required to build the Projects page.",
                priority="P2",
                suggested_question="Will you supply the project photos, descriptions, and PDF resume?",
            ),
        ],
    )
    result = validate_and_build_response(original, payload, "mock-model")
    assert result.summary_metrics.confirmed_count == 4
    assert result.summary_metrics.exclusion_count == 1
    assert result.summary_metrics.reclassified_count == 1
    assert len(result.deliverables_checklist) == 2
    assert all("blog" not in d.deliverable.lower() for d in result.deliverables_checklist)
    assert all("testimonials" not in d.deliverable.lower() for d in result.deliverables_checklist)
    # Redundant deadline gap was dropped because exact date is confirmed!
    assert all(m.decision_area != "deadline" for m in result.missing_requirements)
    assert len(result.missing_requirements) == 1


# ---------------------------------------------------------------------------
# 5. Analyzer Error Handling & Invalid AI Output Tests
# ---------------------------------------------------------------------------


def test_missing_api_key_returns_503(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    res = client.post("/analyze", json={"request_text": BAKERY_REQUEST})
    assert res.status_code == 503
    assert res.json()["error_code"] == "MISSING_API_KEY"


def test_invalid_ai_json_raises_invalid_ai_output() -> None:
    def bad_json_caller(_req: str, _key: str, _model: str, _timeout: float) -> str:
        return "{not valid json!!!"

    with pytest.raises(analyzer.InvalidAIOutputError) as exc_info:
        asyncio.run(analyzer.analyze_request(BAKERY_REQUEST, llm_callable=bad_json_caller))
    assert exc_info.value.status_code == 502
    assert exc_info.value.error_code == "INVALID_AI_JSON"


def test_invalid_ai_schema_raises_invalid_ai_output() -> None:
    def bad_schema_caller(_req: str, _key: str, _model: str, _timeout: float) -> str:
        # Missing required fields like project_title, project_domain, etc.
        return json.dumps({"candidate_requirements": [{"proposed_status": "maybe"}]})

    with pytest.raises(analyzer.InvalidAIOutputError) as exc_info:
        asyncio.run(analyzer.analyze_request(BAKERY_REQUEST, llm_callable=bad_schema_caller))
    assert exc_info.value.status_code == 502
    assert exc_info.value.error_code == "INVALID_AI_SCHEMA"


def test_ai_service_failure_and_empty_output() -> None:
    def failing_caller(_req: str, _key: str, _model: str, _timeout: float) -> str:
        raise analyzer.UpstreamAIServiceError("Gemini outage", status_code=503, error_code="AI_SERVICE_ERROR")

    with pytest.raises(analyzer.UpstreamAIServiceError) as exc_info:
        asyncio.run(analyzer.analyze_request(BAKERY_REQUEST, llm_callable=failing_caller))
    assert exc_info.value.status_code == 503

    def empty_caller(_req: str, _key: str, _model: str, _timeout: float) -> str:
        return "   "

    with pytest.raises(analyzer.InvalidAIOutputError) as empty_exc:
        asyncio.run(analyzer.analyze_request(BAKERY_REQUEST, llm_callable=empty_caller))
    assert empty_exc.value.error_code == "EMPTY_AI_RESPONSE"


def test_ai_timeout_returns_504(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GEMINI_TIMEOUT_SECONDS", "5")
    # Also lower wrapper timeout via quick helper test using direct TimeoutError.
    def timeout_caller(_req: str, _key: str, _model: str, _timeout: float) -> str:
        raise analyzer.AITimeoutError(5.0)

    with pytest.raises(analyzer.AITimeoutError) as exc_info:
        asyncio.run(analyzer.analyze_request(BAKERY_REQUEST, llm_callable=timeout_caller))
    assert exc_info.value.status_code == 504
    assert exc_info.value.error_code == "AI_TIMEOUT"


def test_valid_mocked_llm_roundtrip_parses_code_fenced_json() -> None:
    raw = "```json\n" + _sample_bakery_payload().model_dump_json() + "\n```"

    def fenced_caller(_req: str, _key: str, _model: str, _timeout: float) -> str:
        return raw

    result = asyncio.run(analyzer.analyze_request(BAKERY_REQUEST, llm_callable=fenced_caller))
    assert result.original_request == BAKERY_REQUEST
    assert result.project_brief.project_title == "Bakery Website"
    assert len(result.deliverables_checklist) >= 2


# ---------------------------------------------------------------------------
# 6. Regression Tests for Audit Fixes (Auth, Quota, Safety-Block, Conflicts)
# ---------------------------------------------------------------------------


def _make_fake_genai_error(code: int, message: str, status: str = ""):
    from google.genai import errors as genai_errors

    class _FakeAPIError(genai_errors.APIError):
        def __init__(self):
            self.code = code
            self.message = message
            self.status = status
            Exception.__init__(self, message)

    return _FakeAPIError()


@pytest.mark.parametrize(
    ("code", "message", "status", "expected_http", "expected_code"),
    [
        (400, "API key not valid. Please pass a valid API key.", "INVALID_ARGUMENT", 503, "AI_AUTH_FAILED"),
        (401, "Unauthenticated", "UNAUTHENTICATED", 503, "AI_AUTH_FAILED"),
        (403, "Permission denied", "PERMISSION_DENIED", 503, "AI_AUTH_FAILED"),
        (429, "Quota exceeded for quota metric", "RESOURCE_EXHAUSTED", 503, "AI_RATE_LIMITED"),
        (404, "Model not found", "NOT_FOUND", 502, "AI_MODEL_NOT_FOUND"),
        (503, "This model is currently experiencing high demand.", "UNAVAILABLE", 503, "AI_TEMPORARILY_UNAVAILABLE"),
    ],
)
def test_gemini_api_error_mapping_hides_secrets(
    monkeypatch: pytest.MonkeyPatch,
    code: int,
    message: str,
    status: str,
    expected_http: int,
    expected_code: str,
) -> None:
    from google import genai

    fake_err = _make_fake_genai_error(code, message, status)

    class _FakeModels:
        def generate_content(self, **_kwargs):
            raise fake_err

    class _FakeClient:
        def __init__(self, **_kwargs):
            self.models = _FakeModels()

    monkeypatch.setattr(genai, "Client", _FakeClient)
    secret_key = "SUPER_SECRET_TEST_KEY_12345"
    with pytest.raises(analyzer.UpstreamAIServiceError) as exc_info:
        analyzer._call_gemini_sync(BAKERY_REQUEST, secret_key, "gemini-3-flash-preview", 15.0)
    assert exc_info.value.status_code == expected_http
    assert exc_info.value.error_code == expected_code
    assert secret_key not in exc_info.value.message


def test_gemini_network_error_and_blocked_response_text(monkeypatch: pytest.MonkeyPatch) -> None:
    from google import genai

    class _NetworkFailModels:
        def generate_content(self, **_kwargs):
            raise ConnectionError("DNS lookup failed")

    class _NetworkFailClient:
        def __init__(self, **_kwargs):
            self.models = _NetworkFailModels()

    monkeypatch.setattr(genai, "Client", _NetworkFailClient)
    with pytest.raises(analyzer.UpstreamAIServiceError) as exc_info:
        analyzer._call_gemini_sync(BAKERY_REQUEST, "fake-key", "gemini-3-flash-preview", 15.0)
    assert exc_info.value.error_code == "AI_NETWORK_ERROR"

    class _BlockedResponse:
        @property
        def text(self):
            raise ValueError("No text parts (safety block)")

    class _BlockedModels:
        def generate_content(self, **_kwargs):
            return _BlockedResponse()

    class _BlockedClient:
        def __init__(self, **_kwargs):
            self.models = _BlockedModels()

    monkeypatch.setattr(genai, "Client", _BlockedClient)
    with pytest.raises(analyzer.InvalidAIOutputError) as blocked_exc:
        analyzer._call_gemini_sync(BAKERY_REQUEST, "fake-key", "gemini-3-flash-preview", 15.0)
    assert blocked_exc.value.error_code == "EMPTY_AI_RESPONSE"


def test_no_false_conflict_on_bank_account_and_no_login() -> None:
    original = "Build an invoice website that displays our bank account details. No login required."
    payload = GeminiAnalysisPayload(
        project_title="Invoice Website",
        project_domain="website",
        project_overview="Invoice website displaying bank account details without login.",
        project_objective="To be confirmed",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Display bank account details.",
                category="content",
                proposed_status="confirmed",
                source_quote="displays our bank account details.",
                explanation="Explicit content requirement.",
            ),
            AICandidateRequirement(
                requirement_text="No login required.",
                category="exclusion",
                proposed_status="confirmed",
                source_quote="No login required.",
                explanation="Explicit exclusion.",
                is_negation=True,
            ),
        ],
    )
    result = validate_and_build_response(original, payload, "mock-model")
    assert len(result.conflicts) == 0
    assert len(result.confirmed_requirements) == 2


def test_generic_words_do_not_falsely_flag_deliverable_clarification() -> None:
    original = "Build a website with a menu page and an enquiry form."
    payload = GeminiAnalysisPayload(
        project_title="Website",
        project_domain="website",
        project_overview="Website with menu page and enquiry form.",
        project_objective="To be confirmed",
        candidate_requirements=[
            AICandidateRequirement(
                requirement_text="Include a menu page.",
                category="feature",
                proposed_status="confirmed",
                source_quote="a menu page",
                explanation="Explicit menu page.",
                is_deliverable_candidate=True,
                deliverable_title="Menu page",
            ),
            AICandidateRequirement(
                requirement_text="Include an enquiry form.",
                category="feature",
                proposed_status="confirmed",
                source_quote="an enquiry form.",
                explanation="Explicit enquiry form.",
                is_deliverable_candidate=True,
                deliverable_title="Enquiry form",
            ),
        ],
        missing_requirements=[
            AIMissingItem(
                topic="Website hosting",
                decision_area="hosting",
                reason_relevant="Needs hosting.",
                why_it_matters="Launch dependency.",
                priority="P2",
                suggested_question="Where will it be hosted?",
            ),
            AIMissingItem(
                topic="Menu content and prices",
                decision_area="content",
                reason_relevant="Menu needs items and prices.",
                why_it_matters="Layout and data.",
                priority="P2",
                suggested_question="Will you supply menu items and prices?",
            ),
        ],
    )
    result = validate_and_build_response(original, payload, "mock-model")
    by_title = {d.deliverable: d for d in result.deliverables_checklist}
    assert by_title["Menu page"].needs_clarification is True
    assert "Menu content" in (by_title["Menu page"].clarification_note or "")
    assert by_title["Enquiry form"].needs_clarification is False

