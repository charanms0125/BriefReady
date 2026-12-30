"""Deterministic evidence verification, negation/conflict detection, and brief generation.

This module enforces BriefReady's core invariants independently of Gemini:
- Every Confirmed and Unclear finding must contain a quotation verified in the original request.
- Unverified quotations are never shown as Confirmed (they are rejected into an audit trail).
- Tentative wording, vague/subjective terms, and conflicting statements are flagged/reclassified.
- Explicit exclusions and negations are identified and preserved separately.
- Deliverables checklists are built strictly from validated Confirmed non-exclusion requirements.
- All 15 project brief sections are generated without inventing unavailable facts.
"""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Dict, List, Optional, Sequence, Set, Tuple

from schemas import (
    AICandidateRequirement,
    AIClarificationQuestion,
    AIConflictItem,
    AIMissingItem,
    AnalysisResponse,
    ClarificationPriority,
    ClarificationQuestion,
    ConflictFinding,
    DeliverableItem,
    GeminiAnalysisPayload,
    MatchType,
    MissingRequirement,
    PriorityLabel,
    ProjectBrief,
    RejectedFinding,
    SummaryMetrics,
    ValidatedRequirement,
    ValidationNotice,
)

PRIORITY_ORDER: Dict[ClarificationPriority, int] = {"P1": 0, "P2": 1, "P3": 2}
PRIORITY_LABELS: Dict[ClarificationPriority, PriorityLabel] = {
    "P1": "Essential",
    "P2": "Important",
    "P3": "Optional",
}

# High-signal vague/subjective/urgency terms that should be clarified even if the AI misses them.
HIGH_SIGNAL_VAGUE_TERMS: Dict[str, str] = {
    "modern": "Visual style and design benchmarks are subjective and open to interpretation.",
    "simple": "Simplicity in layout, features, or workflow means different things to different clients.",
    "user-friendly": "Usability expectations need concrete standards (e.g., mobile layout, accessibility, steps).",
    "user friendly": "Usability expectations need concrete standards (e.g., mobile layout, accessibility, steps).",
    "intuitive": "Intuitiveness is subjective and needs specific navigation or workflow expectations.",
    "professional": "Tone, visual polish, and brand expectations are subjective.",
    "affordable": "Budget range or cost limit is not defined.",
    "cheap": "Budget range or cost limit is not defined.",
    "budget-friendly": "Budget range or cost limit is not defined.",
    "quickly": "No concrete timeframe or target delivery date is specified.",
    "asap": "Urgency wording does not define an actual target deadline or milestone date.",
    "as soon as possible": "Urgency wording does not define an actual target deadline or milestone date.",
    "urgent": "Urgency level does not specify a concrete deadline or priority trade-off.",
    "urgently": "Urgency level does not specify a concrete deadline or priority trade-off.",
    "immediately": "Immediate delivery expectation lacks a specific feasible launch date.",
    "soon": "No concrete delivery date or timeframe is specified.",
    "sleek": "Visual style preference is subjective without reference examples.",
    "minimalist": "Level of visual minimalism and content density is undefined.",
    "attractive": "Aesthetic preference is subjective without examples or brand guidelines.",
    "seamless": "Integration or workflow smoothness lacks measurable acceptance criteria.",
    "scalable": "Expected growth volume (users, traffic, data) is unspecified.",
    "robust": "Reliability, error handling, or load expectations are unspecified.",
    "high-quality": "Quality expectations are subjective without measurable standards.",
    "high quality": "Quality expectations are subjective without measurable standards.",
    "premium": "Premium look, features, or budget level is undefined.",
    "easy to use": "Ease of use lacks concrete usability or accessibility criteria.",
    "fast": "Performance target or delivery speed expectation is unspecified.",
}

# Broader vague-term list used to flag existing Confirmed claims for human review.
SECONDARY_VAGUE_TERMS: Set[str] = {
    "clean",
    "minimal",
    "nice",
    "good",
    "great",
    "amazing",
    "awesome",
    "best",
    "beautiful",
    "cool",
    "fresh",
    "engaging",
    "catchy",
    "reasonable",
    "inexpensive",
    "cost-effective",
    "rapid",
    "right away",
    "shortly",
    "flexible",
    "powerful",
    "advanced",
    "basic",
    "lightweight",
    "high-end",
    "innovative",
    "creative",
    "dynamic",
    "smart",
    "appropriate",
    "suitable",
    "standard",
    "regular",
    "several",
    "various",
    "approximately",
    "roughly",
    "etc",
    "and more",
    "smooth",
}

VAGUE_DEFAULT_QUESTIONS: Dict[str, Tuple[str, str, ClarificationPriority]] = {
    "modern": (
        "What specific visual style, colors, typography, or example references represent 'modern' for you?",
        "What visual style is expected?",
        "P2",
    ),
    "simple": (
        "What does 'simple' mean for this project in terms of layout, number of features, or user steps?",
        "Whether simplicity applies to visual design, functionality, or both.",
        "P2",
    ),
    "user-friendly": (
        "Which usability expectations matter most (e.g., mobile responsiveness, readability, accessibility, minimal clicks)?",
        "Concrete usability goals and target user needs.",
        "P2",
    ),
    "user friendly": (
        "Which usability expectations matter most (e.g., mobile responsiveness, readability, accessibility, minimal clicks)?",
        "Concrete usability goals and target user needs.",
        "P2",
    ),
    "asap": (
        "What is the actual target launch date or deadline, and is it flexible?",
        "A concrete calendar deadline and any hard launch constraints.",
        "P1",
    ),
    "as soon as possible": (
        "What is the actual target launch date or deadline, and is it flexible?",
        "A concrete calendar deadline and any hard launch constraints.",
        "P1",
    ),
    "quickly": (
        "What specific timeframe or completion date do you need this delivered by?",
        "A concrete delivery timeline.",
        "P1",
    ),
    "urgent": (
        "What is the hard deadline, and which features are essential for the first release?",
        "Concrete deadline and MVP scope priority.",
        "P1",
    ),
    "urgently": (
        "What is the hard deadline, and which features are essential for the first release?",
        "Concrete deadline and MVP scope priority.",
        "P1",
    ),
    "immediately": (
        "What is the earliest acceptable delivery date or phased milestone schedule?",
        "A realistic calendar deadline and rollout expectation.",
        "P1",
    ),
    "soon": (
        "What specific target date or week are you aiming to finish by?",
        "A measurable target deadline.",
        "P1",
    ),
    "affordable": (
        "What budget range or upper cost limit do you have in mind for this project?",
        "A concrete budget range.",
        "P1",
    ),
    "cheap": (
        "What budget range or cost constraints should guide the scope?",
        "A concrete budget range.",
        "P1",
    ),
    "budget-friendly": (
        "What budget range or upper limit should this solution stay within?",
        "A concrete budget range.",
        "P1",
    ),
    "professional": (
        "Can you share reference examples or brand guidelines that reflect the 'professional' feel you expect?",
        "Visual tone, brand style, and reference examples.",
        "P2",
    ),
    "fast": (
        "Does 'fast' refer to delivery timeline or runtime performance, and what specific target should be met?",
        "Whether speed means timeline or performance, plus a measurable target.",
        "P2",
    ),
    "scalable": (
        "What expected volume of users, traffic, or data should the solution support over the next 12 months?",
        "Concrete capacity and growth requirements.",
        "P2",
    ),
}

# Tentative / conditional phrasing patterns.
TENTATIVE_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    ("maybe", re.compile(r"\bmaybe\b", re.IGNORECASE)),
    ("perhaps", re.compile(r"\bperhaps\b", re.IGNORECASE)),
    ("might", re.compile(r"\bmight\b", re.IGNORECASE)),
    ("possibly", re.compile(r"\bpossibly\b", re.IGNORECASE)),
    ("probably", re.compile(r"\bprobably\b", re.IGNORECASE)),
    ("hopefully", re.compile(r"\bhopefully\b", re.IGNORECASE)),
    ("ideally", re.compile(r"\bideally\b", re.IGNORECASE)),
    ("if possible", re.compile(r"\bif possible\b", re.IGNORECASE)),
    ("nice to have", re.compile(r"\bnice[- ]to[- ]have\b", re.IGNORECASE)),
    ("optional", re.compile(r"\boptional(?:ly)?\b", re.IGNORECASE)),
    ("thinking about", re.compile(r"\bthinking (?:about|of)\b", re.IGNORECASE)),
    ("considering", re.compile(r"\bconsidering\b", re.IGNORECASE)),
    ("tentative", re.compile(r"\btentative(?:ly)?\b", re.IGNORECASE)),
    ("if budget allows", re.compile(r"\bif budget allows\b", re.IGNORECASE)),
    ("if time allows", re.compile(r"\bif time allows\b", re.IGNORECASE)),
    ("not sure", re.compile(r"\b(?:not sure|unsure)\b", re.IGNORECASE)),
    ("would be nice", re.compile(r"\bwould be nice\b", re.IGNORECASE)),
    ("could include", re.compile(r"\bcould\s+(?:also\s+)?(?:include|add|have|support)\b", re.IGNORECASE)),
    ("depends", re.compile(r"\bdepends on\b", re.IGNORECASE)),
    ("later phase", re.compile(r"\b(?:in a |for a )?later (?:phase|version)\b", re.IGNORECASE)),
]

# Explicit exclusion / negation phrasing patterns.
NEGATION_PATTERNS: List[re.Pattern[str]] = [
    re.compile(r"\bdo not\s+(?:include|add|build|support|require|need|want|use|allow|have|implement|create|enable)\b", re.IGNORECASE),
    re.compile(r"\bdon['’]t\s+(?:include|add|build|support|require|need|want|use|allow|have|implement|create|enable)\b", re.IGNORECASE),
    re.compile(r"\bdont\s+(?:include|add|build|support|require|need|want|use|allow|have|implement|create|enable)\b", re.IGNORECASE),
    re.compile(r"\bshould not\s+(?:include|add|build|support|require|need|want|use|allow|have|implement|create|enable)\b", re.IGNORECASE),
    re.compile(r"\bshouldn['’]t\s+(?:include|add|build|support|require|need|want|use|allow|have|implement|create|enable)\b", re.IGNORECASE),
    re.compile(r"\bmust not\s+(?:include|add|build|support|require|need|want|use|allow|have|implement|create|enable)\b", re.IGNORECASE),
    re.compile(r"\bwill not\s+(?:include|add|build|support|require|need|want|use|allow|have|implement|create|enable)\b", re.IGNORECASE),
    re.compile(r"\bwon['’]t\s+(?:include|add|build|support|require|need|want|use|allow|have|implement|create|enable)\b", re.IGNORECASE),
    re.compile(r"\bno\s+(?!later\b|more than\b|worries\b|problem\b|idea\b|doubt\b|matter\b)[a-z][a-z0-9\-/]*", re.IGNORECASE),
    re.compile(r"\bwithout\s+(?:any\s+)?[a-z][a-z0-9\-/]*", re.IGNORECASE),
    re.compile(r"\bexclude[sd]?\b", re.IGNORECASE),
    re.compile(r"\bexcluding\b", re.IGNORECASE),
    re.compile(r"\bout of scope\b", re.IGNORECASE),
    re.compile(r"\bnever\s+(?:include|store|require|allow|share|use|add)\b", re.IGNORECASE),
    re.compile(r"\bnot required\b", re.IGNORECASE),
    re.compile(r"\bavoid\s+(?:adding|including|using|building)\b", re.IGNORECASE),
]

CLAUSE_NEGATION_REGEX = re.compile(
    r"\b(?:do not|don['’]t|dont|should not|shouldn['’]t|must not|mustn['’]t|"
    r"will not|won['’]t|cannot|can['’]t|no|without|exclude[sd]?|excluding|"
    r"out of scope|never|avoid|disable[sd]?|not\s+(?:include|require|need|want|support|allow|have|add|use|accept|process))\b",
    re.IGNORECASE,
)

# Phrases that contain "no" or "not" without actually negating a feature topic.
FALSE_NEGATION_SNIPPETS = re.compile(
    r"\b(?:no later than|no more than|no problem|no worries|no idea|not sure|not decided|not yet)\b",
    re.IGNORECASE,
)

# Topic groups for deterministic contradiction detection.
CONFLICT_TOPICS: List[Tuple[str, re.Pattern[str]]] = [
    (
        "online payments",
        re.compile(
            r"\b(?:online\s+payments?|payment\s+gateways?|payment\s+functionality|"
            r"payment\s+processing|card\s+payments?|accept(?:ing)?\s+payments?|"
            r"checkout\s+payments?|stripe|razorpay|paypal)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "user login and accounts",
        re.compile(
            r"\b(?:login|log\s+in|sign\s+in|(?:user|customer|member|client)\s+accounts?|"
            r"authentication|auth|registration|sign\s+up)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "online ordering",
        re.compile(
            r"\b(?:online\s+order(?:ing|s)?|place\s+orders?\s+online|shopping\s+cart|e-?commerce|order\s+online)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "mobile app",
        re.compile(r"\b(?:mobile\s+apps?|ios\s+app|android\s+app|native\s+app)\b", re.IGNORECASE),
    ),
    (
        "admin dashboard",
        re.compile(r"\b(?:admin\s+panel|admin\s+dashboard|cms|content\s+management)\b", re.IGNORECASE),
    ),
    (
        "booking or reservations",
        re.compile(r"\b(?:online\s+booking|booking|reservations?|appointments?)\b", re.IGNORECASE),
    ),
    (
        "database storage",
        re.compile(r"\b(?:database|persistent\s+storage|data\s+storage)\b", re.IGNORECASE),
    ),
    (
        "blog section",
        re.compile(r"\b(?:blog|articles?\s+section|news\s+section)\b", re.IGNORECASE),
    ),
    (
        "live chat",
        re.compile(r"\b(?:live\s+chat|chatbot|messaging\s+feature)\b", re.IGNORECASE),
    ),
    (
        "multilingual support",
        re.compile(r"\b(?:multilingual|multi-language|multiple\s+languages?|translation)\b", re.IGNORECASE),
    ),
    (
        "email or SMS notifications",
        re.compile(r"\b(?:email\s+notifications?|sms\s+notifications?|push\s+notifications?)\b", re.IGNORECASE),
    ),
]

STOPWORDS: Set[str] = {
    "a", "an", "the", "and", "or", "for", "to", "of", "in", "on", "at", "by", "with",
    "from", "as", "is", "are", "was", "were", "be", "been", "being", "that", "this",
    "it", "its", "should", "must", "will", "can", "could", "would", "do", "does",
    "what", "which", "who", "when", "where", "how", "why", "need", "needs", "want",
    "wants", "include", "includes", "have", "has", "any", "some", "client", "project",
    "request", "please", "you", "your", "they", "their", "we", "our", "if",
}

# Generic terms ignored when linking deliverables to related missing gaps so
# e.g. "Menu page" does not falsely flag "Website hosting".
GENERIC_LINKING_WORDS: Set[str] = {
    "website", "site", "web", "app", "application", "system", "platform", "tool",
    "page", "pages", "build", "create", "develop", "design", "add", "make",
    "support", "feature", "features", "user", "users", "data", "online",
    "requirements", "requirement", "details", "detail", "section", "portal",
}


@dataclass(frozen=True)
class QuoteMatch:
    """Result of verifying a candidate quotation against the unaltered original request."""

    verified: bool
    match_type: MatchType
    matched_text: str
    start_index: Optional[int]
    end_index: Optional[int]


def _normalize_char(ch: str) -> str:
    """Normalize typographic quotes/dashes for tolerant matching while preserving length."""
    if ch in ("\u2018", "\u2019", "\u2032"):
        return "'"
    if ch in ("\u201c", "\u201d"):
        return '"'
    if ch in ("\u2013", "\u2014"):
        return "-"
    return ch


def _build_normalized_index(text: str) -> Tuple[str, List[int]]:
    """Collapse whitespace runs and lowercase text while mapping each char to its original index."""
    chars: List[str] = []
    index_map: List[int] = []
    in_space = False

    for idx, ch in enumerate(text):
        norm_ch = _normalize_char(ch)
        if norm_ch.isspace():
            if not in_space and chars:
                chars.append(" ")
                index_map.append(idx)
                in_space = True
        else:
            chars.append(norm_ch.lower())
            index_map.append(idx)
            in_space = False

    while chars and chars[-1] == " ":
        chars.pop()
        index_map.pop()

    return "".join(chars), index_map


def verify_source_quote(original_request: str, quote: Optional[str]) -> QuoteMatch:
    """Verify that `quote` exists in `original_request` (allowing case/whitespace differences)."""
    if not quote or not quote.strip():
        return QuoteMatch(False, "unverified", "", None, None)

    cleaned_quote = quote.strip()
    # Guard against meaningless 1-2 character punctuation fragments.
    if not re.search(r"[A-Za-z0-9]", cleaned_quote):
        return QuoteMatch(False, "unverified", cleaned_quote, None, None)

    # 1. Exact substring match.
    exact_pos = original_request.find(cleaned_quote)
    if exact_pos != -1:
        end_pos = exact_pos + len(cleaned_quote)
        return QuoteMatch(
            True,
            "exact",
            original_request[exact_pos:end_pos],
            exact_pos,
            end_pos,
        )

    # 2. Case-insensitive, whitespace-collapsed match with exact original character slice recovery.
    norm_orig, orig_map = _build_normalized_index(original_request)
    norm_quote, _ = _build_normalized_index(cleaned_quote)

    if not norm_quote or len(norm_quote) < 2:
        return QuoteMatch(False, "unverified", cleaned_quote, None, None)

    pos = norm_orig.find(norm_quote)
    if pos == -1:
        # Also allow stripping outer wrapping quotes that models occasionally add.
        stripped_outer = norm_quote.strip("\"'")
        if len(stripped_outer) >= 2:
            pos = norm_orig.find(stripped_outer)
            if pos != -1:
                norm_quote = stripped_outer

    if pos != -1:
        start_orig = orig_map[pos]
        end_orig = orig_map[pos + len(norm_quote) - 1] + 1
        return QuoteMatch(
            True,
            "normalized",
            original_request[start_orig:end_orig],
            start_orig,
            end_orig,
        )

    return QuoteMatch(False, "unverified", cleaned_quote, None, None)


def _compile_phrase_pattern(term: str) -> re.Pattern[str]:
    escaped = re.escape(term).replace(r"\ ", r"\s+")
    return re.compile(rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])", re.IGNORECASE)


_HIGH_VAGUE_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    (term, _compile_phrase_pattern(term))
    for term in sorted(HIGH_SIGNAL_VAGUE_TERMS.keys(), key=len, reverse=True)
]
_SECONDARY_VAGUE_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    (term, _compile_phrase_pattern(term))
    for term in sorted(SECONDARY_VAGUE_TERMS, key=len, reverse=True)
]


def detect_vague_terms(text: str, include_secondary: bool = False) -> List[Tuple[str, int, int]]:
    """Return non-overlapping vague term hits `(term, start, end)` in `text`."""
    found: List[Tuple[str, int, int]] = []
    occupied: List[Tuple[int, int]] = []

    patterns = list(_HIGH_VAGUE_PATTERNS)
    if include_secondary:
        patterns.extend(_SECONDARY_VAGUE_PATTERNS)

    for term, pattern in patterns:
        for match in pattern.finditer(text):
            start, end = match.start(), match.end()
            if any(not (end <= o_start or start >= o_end) for o_start, o_end in occupied):
                continue
            occupied.append((start, end))
            found.append((term, start, end))

    found.sort(key=lambda item: item[1])
    return found


def detect_tentative_markers(text: str) -> List[str]:
    """Identify tentative or conditional expressions in `text`."""
    markers: List[str] = []
    for label, pattern in TENTATIVE_PATTERNS:
        if pattern.search(text):
            markers.append(label)
    return markers


def detect_negation(text: str) -> bool:
    """Return True if `text` contains an explicit exclusion or negation statement."""
    sanitized = FALSE_NEGATION_SNIPPETS.sub(" ", text)
    return any(pattern.search(sanitized) for pattern in NEGATION_PATTERNS)


def _split_clauses_with_spans(text: str) -> List[Tuple[str, int, int]]:
    """Split text into sentence/clause spans `(clause_text, start, end)` preserving offsets."""
    clauses: List[Tuple[str, int, int]] = []
    # Split on sentence punctuation, newlines, semicolons, or strong contrast conjunctions.
    splitter = re.compile(r"(?:[.!?;]+|\r?\n+|\s+\b(?:but|however|although|whereas|yet)\b\s+)", re.IGNORECASE)
    cursor = 0
    for match in splitter.finditer(text):
        seg = text[cursor : match.start()]
        _append_trimmed_span(clauses, seg, cursor)
        cursor = match.end()
    _append_trimmed_span(clauses, text[cursor:], cursor)
    return clauses


def _append_trimmed_span(target: List[Tuple[str, int, int]], segment: str, offset: int) -> None:
    stripped = segment.strip()
    if not stripped:
        return
    leading = len(segment) - len(segment.lstrip())
    start = offset + leading
    end = start + len(stripped)
    target.append((stripped, start, end))


def _spans_overlap(a_start: Optional[int], a_end: Optional[int], b_start: Optional[int], b_end: Optional[int]) -> bool:
    if a_start is None or a_end is None or b_start is None or b_end is None:
        return False
    return not (a_end <= b_start or a_start >= b_end)


def _tokenize(text: str) -> Set[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return {tok for tok in tokens if len(tok) > 1 and tok not in STOPWORDS}


def _jaccard(a: Set[str], b: Set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def _normalize_key(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", " ", text.lower())).strip()


def _detect_deterministic_conflicts(original_request: str) -> List[Dict[str, object]]:
    """Detect direct positive-vs-negative contradictions across clauses on shared topics."""
    clauses = _split_clauses_with_spans(original_request)
    detected: List[Dict[str, object]] = []
    seen_pairs: Set[Tuple[str, int, int]] = set()

    for topic_label, topic_pattern in CONFLICT_TOPICS:
        positive_hits: List[Tuple[str, int, int]] = []
        negative_hits: List[Tuple[str, int, int]] = []

        for clause_text, start, end in clauses:
            if not topic_pattern.search(clause_text):
                continue
            sanitized = FALSE_NEGATION_SNIPPETS.sub(" ", clause_text)
            if CLAUSE_NEGATION_REGEX.search(sanitized):
                negative_hits.append((clause_text, start, end))
            else:
                positive_hits.append((clause_text, start, end))

        for pos_clause, p_start, p_end in positive_hits:
            for neg_clause, n_start, n_end in negative_hits:
                if p_start == n_start and p_end == n_end:
                    continue
                pair_key = (topic_label, min(p_start, n_start), max(p_start, n_start))
                if pair_key in seen_pairs:
                    continue
                seen_pairs.add(pair_key)
                detected.append(
                    {
                        "summary": f"Conflicting statements about {topic_label}",
                        "statement_a_quote": pos_clause,
                        "statement_a_start": p_start,
                        "statement_a_end": p_end,
                        "statement_b_quote": neg_clause,
                        "statement_b_start": n_start,
                        "statement_b_end": n_end,
                        "explanation": (
                            f"One statement appears to request {topic_label} while another "
                            f"appears to exclude or prohibit {topic_label}. Both must be clarified "
                            "before implementation."
                        ),
                        "clarification_question": (
                            f"Your request contains conflicting statements about {topic_label}. "
                            f"Should {topic_label} be included or excluded?"
                        ),
                    }
                )
    return detected


def _merge_and_validate_conflicts(
    original_request: str,
    ai_conflicts: Sequence[AIConflictItem],
    notices: List[ValidationNotice],
) -> List[ConflictFinding]:
    """Validate AI conflicts against original text and merge with deterministic detections."""
    conflicts: List[ConflictFinding] = []
    det_conflicts = _detect_deterministic_conflicts(original_request)
    used_det_indices: Set[int] = set()

    for item in ai_conflicts:
        match_a = verify_source_quote(original_request, item.statement_a_quote)
        match_b = verify_source_quote(original_request, item.statement_b_quote)

        if not (match_a.verified and match_b.verified):
            notices.append(
                ValidationNotice(
                    code="CONFLICT_QUOTE_UNVERIFIED",
                    severity="warning",
                    message=(
                        f"Ignored AI-reported conflict '{item.summary}' because one or both "
                        "quotations could not be verified in the original request."
                    ),
                )
            )
            continue

        # Check if this overlaps a deterministic conflict.
        source: str = "ai"
        for idx, det in enumerate(det_conflicts):
            d_a = (det["statement_a_start"], det["statement_a_end"])
            d_b = (det["statement_b_start"], det["statement_b_end"])
            same_dir = _spans_overlap(match_a.start_index, match_a.end_index, d_a[0], d_a[1]) and _spans_overlap(
                match_b.start_index, match_b.end_index, d_b[0], d_b[1]
            )
            rev_dir = _spans_overlap(match_a.start_index, match_a.end_index, d_b[0], d_b[1]) and _spans_overlap(
                match_b.start_index, match_b.end_index, d_a[0], d_a[1]
            )
            if same_dir or rev_dir:
                source = "both"
                used_det_indices.add(idx)

        conflict_id = f"CONF-{len(conflicts) + 1:03d}"
        conflicts.append(
            ConflictFinding(
                id=conflict_id,
                summary=item.summary.strip(),
                statement_a_quote=match_a.matched_text,
                statement_a_start=match_a.start_index,
                statement_a_end=match_a.end_index,
                statement_b_quote=match_b.matched_text,
                statement_b_start=match_b.start_index,
                statement_b_end=match_b.end_index,
                quotes_verified=True,
                source=source,  # type: ignore[arg-type]
                explanation=item.explanation.strip(),
                clarification_question=item.clarification_question.strip(),
                severity="high",
            )
        )

    for idx, det in enumerate(det_conflicts):
        if idx in used_det_indices:
            continue
        conflict_id = f"CONF-{len(conflicts) + 1:03d}"
        conflicts.append(
            ConflictFinding(
                id=conflict_id,
                summary=str(det["summary"]),
                statement_a_quote=str(det["statement_a_quote"]),
                statement_a_start=int(det["statement_a_start"]),  # type: ignore[arg-type]
                statement_a_end=int(det["statement_a_end"]),  # type: ignore[arg-type]
                statement_b_quote=str(det["statement_b_quote"]),
                statement_b_start=int(det["statement_b_start"]),  # type: ignore[arg-type]
                statement_b_end=int(det["statement_b_end"]),  # type: ignore[arg-type]
                quotes_verified=True,
                source="deterministic",
                explanation=str(det["explanation"]),
                clarification_question=str(det["clarification_question"]),
                severity="high",
            )
        )
        notices.append(
            ValidationNotice(
                code="DETERMINISTIC_CONFLICT_DETECTED",
                severity="warning",
                message=f"Deterministic check flagged: {det['summary']}.",
                related_id=conflict_id,
            )
        )

    return conflicts


def _is_vague_core_to_requirement(term: str, candidate: AICandidateRequirement, matched_quote: str) -> bool:
    """Determine whether a vague term is central to a requirement vs incidental context."""
    req_vague = {t for t, _, _ in detect_vague_terms(candidate.requirement_text, include_secondary=False)}
    if term in req_vague:
        return True
    # If the quoted clause itself is short (<= 10 words), the vague term directly describes it.
    if len(matched_quote.split()) <= 10:
        return True
    return False


def _validate_requirements(
    original_request: str,
    candidates: Sequence[AICandidateRequirement],
    conflicts: Sequence[ConflictFinding],
    notices: List[ValidationNotice],
    rejected_findings: List[RejectedFinding],
) -> Tuple[List[ValidatedRequirement], List[ValidatedRequirement], int]:
    """Validate candidate requirements, enforce evidence/rule checks, and deduplicate."""
    confirmed: List[ValidatedRequirement] = []
    unclear: List[ValidatedRequirement] = []
    reclassified_count = 0
    seen_confirmed_keys: Set[str] = set()
    seen_unclear_keys: Set[str] = set()

    for cand in candidates:
        req_text = cand.requirement_text.strip()
        if not req_text:
            continue

        match = verify_source_quote(original_request, cand.source_quote)
        if not match.verified:
            rejected_findings.append(
                RejectedFinding(
                    requirement_text=req_text,
                    proposed_status=cand.proposed_status,
                    unverified_quote=cand.source_quote.strip(),
                    reason="Source quotation could not be verified in the original request.",
                )
            )
            notices.append(
                ValidationNotice(
                    code="UNVERIFIED_QUOTE_REJECTED",
                    severity="warning",
                    message=(
                        f"Rejected {cand.proposed_status} finding '{req_text}' because the "
                        "source quotation was not found in the original request."
                    ),
                )
            )
            continue

        matched_quote = match.matched_text
        review_reasons: List[str] = []
        needs_review = False
        final_status = cand.proposed_status
        category = cand.category

        # Check tentative wording.
        tentative_hits = detect_tentative_markers(matched_quote)
        is_tentative = cand.is_tentative or bool(tentative_hits)

        # Check explicit negation / exclusion.
        is_negation = cand.is_negation or detect_negation(matched_quote)
        if is_negation and not is_tentative:
            # Explicit exclusions should be recognized as exclusions rather than build features.
            if category != "exclusion":
                category = "exclusion"
                notices.append(
                    ValidationNotice(
                        code="EXCLUSION_RECLASSIFIED",
                        severity="info",
                        message=(
                            f"Categorized '{req_text}' as an explicit exclusion based on "
                            f"negation wording in '{matched_quote}'."
                        ),
                    )
                )

        # Check vague terms inside the quote.
        high_vague_hits = [t for t, _, _ in detect_vague_terms(matched_quote, include_secondary=False)]
        secondary_vague_hits = [
            t
            for t, _, _ in detect_vague_terms(matched_quote, include_secondary=True)
            if t not in high_vague_hits
        ]
        all_vague_terms = list(dict.fromkeys(high_vague_hits + secondary_vague_hits))

        # Check conflict overlap.
        related_conflict_ids: List[str] = []
        for conflict in conflicts:
            if _spans_overlap(
                match.start_index, match.end_index, conflict.statement_a_start, conflict.statement_a_end
            ) or _spans_overlap(
                match.start_index, match.end_index, conflict.statement_b_start, conflict.statement_b_end
            ):
                related_conflict_ids.append(conflict.id)

        unclear_reason = cand.unclear_reason.strip() if cand.unclear_reason else None
        what_needs_clarification = (
            cand.what_needs_clarification.strip() if cand.what_needs_clarification else None
        )
        suggested_question = cand.suggested_question.strip() if cand.suggested_question else None

        # Enforce demotion rules on Confirmed findings.
        if final_status == "confirmed":
            if related_conflict_ids:
                final_status = "unclear"
                needs_review = True
                reason = (
                    f"Overlaps conflicting statement(s): {', '.join(related_conflict_ids)}. "
                    "Conflicts cannot be silently treated as confirmed."
                )
                review_reasons.append(reason)
                unclear_reason = unclear_reason or reason
                what_needs_clarification = what_needs_clarification or "Confirm which conflicting statement is final."
                reclassified_count += 1
            elif is_tentative:
                final_status = "unclear"
                needs_review = True
                marker_list = ", ".join(tentative_hits) if tentative_hits else "tentative phrasing"
                reason = f"Contains tentative or conditional wording ({marker_list})."
                review_reasons.append(reason)
                unclear_reason = unclear_reason or reason
                what_needs_clarification = what_needs_clarification or "Confirm whether this requirement is definitely in scope."
                suggested_question = suggested_question or (
                    f"You mentioned '{matched_quote}'. Should this be treated as a confirmed requirement "
                    "or kept optional for later?"
                )
                reclassified_count += 1
            else:
                core_vague = [
                    t for t in high_vague_hits if _is_vague_core_to_requirement(t, cand, matched_quote)
                ]
                if core_vague:
                    final_status = "unclear"
                    needs_review = True
                    term_str = ", ".join(core_vague)
                    reason = (
                        f"Contains vague or subjective wording ({term_str}) without measurable criteria."
                    )
                    review_reasons.append(reason)
                    unclear_reason = unclear_reason or HIGH_SIGNAL_VAGUE_TERMS.get(core_vague[0], reason)
                    default_q = VAGUE_DEFAULT_QUESTIONS.get(core_vague[0])
                    what_needs_clarification = what_needs_clarification or (
                        default_q[1] if default_q else "Define concrete, measurable criteria."
                    )
                    suggested_question = suggested_question or (
                        default_q[0]
                        if default_q
                        else f"What specific criteria define '{core_vague[0]}' in '{matched_quote}'?"
                    )
                    reclassified_count += 1
                elif high_vague_hits or secondary_vague_hits:
                    needs_review = True
                    terms_note = ", ".join(all_vague_terms)
                    review_reasons.append(
                        f"Quotation also contains subjective wording ({terms_note}); verify scope boundary."
                    )
        else:
            needs_review = True
            if related_conflict_ids:
                review_reasons.append(f"Linked to contradiction: {', '.join(related_conflict_ids)}.")
            if is_tentative:
                review_reasons.append("Contains tentative or conditional wording.")
            if high_vague_hits:
                review_reasons.append(f"Contains vague term(s): {', '.join(high_vague_hits)}.")
            if not unclear_reason:
                unclear_reason = "Flagged as needing clarification before confirmation."
            if not what_needs_clarification:
                what_needs_clarification = "Clarify the exact expected scope or acceptance criteria."

        # Deduplicate within status bucket.
        dedup_key = f"{_normalize_key(req_text)}|{_normalize_key(matched_quote)}"
        if final_status == "confirmed":
            if dedup_key in seen_confirmed_keys:
                continue
            seen_confirmed_keys.add(dedup_key)
            prefix = "REQ-E" if category == "exclusion" else "REQ-C"
            item_id = f"{prefix}-{len(confirmed) + 1:03d}"
            item = ValidatedRequirement(
                id=item_id,
                requirement_text=req_text,
                category=category,
                status="confirmed",
                original_status_from_ai=cand.proposed_status,
                source_quote=matched_quote,
                quote_verified=True,
                match_type=match.match_type,
                start_index=match.start_index,
                end_index=match.end_index,
                explanation=cand.explanation.strip() or "Explicitly supported by the original request.",
                needs_review=needs_review,
                review_reasons=review_reasons,
                is_negation=is_negation,
                is_tentative=is_tentative,
                vague_terms_found=all_vague_terms,
                related_conflict_ids=related_conflict_ids,
            )
            confirmed.append(item)
            if cand.proposed_status == "confirmed" and match.match_type == "normalized":
                notices.append(
                    ValidationNotice(
                        code="QUOTE_NORMALIZED_MATCH",
                        severity="info",
                        message=(
                            f"Matched quotation for {item_id} allowing case/whitespace differences; "
                            "displaying the exact original wording."
                        ),
                        related_id=item_id,
                    )
                )
        else:
            if dedup_key in seen_unclear_keys:
                continue
            seen_unclear_keys.add(dedup_key)
            item_id = f"REQ-U-{len(unclear) + 1:03d}"
            if cand.proposed_status == "confirmed":
                notices.append(
                    ValidationNotice(
                        code="CONFIRMED_RECLASSIFIED_TO_UNCLEAR",
                        severity="warning",
                        message=f"Reclassified '{req_text}' from Confirmed to Unclear: {review_reasons[0]}",
                        related_id=item_id,
                    )
                )
            unclear.append(
                ValidatedRequirement(
                    id=item_id,
                    requirement_text=req_text,
                    category=category,
                    status="unclear",
                    original_status_from_ai=cand.proposed_status,
                    source_quote=matched_quote,
                    quote_verified=True,
                    match_type=match.match_type,
                    start_index=match.start_index,
                    end_index=match.end_index,
                    explanation=cand.explanation.strip() or "Requires clarification before being confirmed.",
                    needs_review=True,
                    review_reasons=review_reasons,
                    is_negation=is_negation,
                    is_tentative=is_tentative,
                    vague_terms_found=all_vague_terms,
                    unclear_reason=unclear_reason,
                    what_needs_clarification=what_needs_clarification,
                    suggested_question=suggested_question,
                    related_conflict_ids=related_conflict_ids,
                )
            )

    # Deterministic safety net: ensure high-signal vague terms present in original_request
    # are surfaced as Unclear even if Gemini overlooked them.
    covered_vague_spans: List[Tuple[str, int, int]] = []
    for req in unclear:
        for t in req.vague_terms_found:
            if req.start_index is not None and req.end_index is not None:
                covered_vague_spans.append((t, req.start_index, req.end_index))

    for term, t_start, t_end in detect_vague_terms(original_request, include_secondary=False):
        already_covered = any(
            c_term == term and _spans_overlap(t_start, t_end, c_start, c_end)
            for c_term, c_start, c_end in covered_vague_spans
        )
        if already_covered:
            continue
        exact_slice = original_request[t_start:t_end]
        default_q = VAGUE_DEFAULT_QUESTIONS.get(term)
        item_id = f"REQ-U-{len(unclear) + 1:03d}"
        unclear.append(
            ValidatedRequirement(
                id=item_id,
                requirement_text=f"Clarify subjective term: '{exact_slice}'",
                category="expectation" if term not in {"asap", "as soon as possible", "quickly", "soon", "urgent", "urgently", "immediately"} else "deadline",
                status="unclear",
                original_status_from_ai="unclear",
                source_quote=exact_slice,
                quote_verified=True,
                match_type="exact",
                start_index=t_start,
                end_index=t_end,
                explanation=(
                    "Detected by BriefReady's deterministic vague-term check because the "
                    "term is ambiguous without measurable criteria."
                ),
                needs_review=True,
                review_reasons=[f"Vague/subjective term '{exact_slice}' detected in original request."],
                is_negation=False,
                is_tentative=False,
                vague_terms_found=[term],
                unclear_reason=HIGH_SIGNAL_VAGUE_TERMS.get(term, "Subjective wording requires clarification."),
                what_needs_clarification=(
                    default_q[1] if default_q else f"Define concrete criteria for '{exact_slice}'."
                ),
                suggested_question=(
                    default_q[0]
                    if default_q
                    else f"What specific, measurable requirement do you mean by '{exact_slice}'?"
                ),
            )
        )
        notices.append(
            ValidationNotice(
                code="DETERMINISTIC_VAGUE_TERM_ADDED",
                severity="info",
                message=f"Added vague term '{exact_slice}' ({item_id}) via deterministic check.",
                related_id=item_id,
            )
        )

    return confirmed, unclear, reclassified_count


def _validate_missing_requirements(
    ai_missing: Sequence[AIMissingItem],
    confirmed: Sequence[ValidatedRequirement],
) -> List[MissingRequirement]:
    """Keep relevant, non-duplicate missing items and ensure 'To be confirmed' labeling."""
    missing: List[MissingRequirement] = []
    seen_topics: List[Set[str]] = []
    confirmed_deadline_specific = any(
        req.category == "deadline" and not req.vague_terms_found for req in confirmed
    )

    for item in ai_missing:
        topic = item.topic.strip()
        if not topic:
            continue
        # Do not flag deadline as missing when a specific non-vague deadline is already confirmed.
        if item.decision_area.strip().lower() == "deadline" and confirmed_deadline_specific:
            continue

        topic_tokens = _tokenize(topic)
        if any(_jaccard(topic_tokens, existing) >= 0.72 for existing in seen_topics):
            continue
        seen_topics.append(topic_tokens)

        missing.append(
            MissingRequirement(
                id=f"REQ-M-{len(missing) + 1:03d}",
                topic=topic,
                decision_area=item.decision_area.strip() or "other",
                status="missing",
                value="To be confirmed",
                reason_relevant=item.reason_relevant.strip() or "Relevant planning gap for this request.",
                why_it_matters=item.why_it_matters.strip() or "Needed to define scope accurately.",
                priority=item.priority,
                suggested_question=item.suggested_question.strip()
                or f"Please clarify the requirement for {topic.lower()}.",
            )
        )

    missing.sort(key=lambda m: (PRIORITY_ORDER[m.priority], m.id))
    # Renumber after priority sorting for clean presentation.
    for idx, item in enumerate(missing, start=1):
        item.id = f"REQ-M-{idx:03d}"
    return missing


def _build_clarification_questions(
    original_request: str,
    ai_questions: Sequence[AIClarificationQuestion],
    unclear: Sequence[ValidatedRequirement],
    missing: Sequence[MissingRequirement],
    conflicts: Sequence[ConflictFinding],
) -> List[ClarificationQuestion]:
    """Build deduplicated, prioritised P1-P3 questions linked to validated findings."""
    raw_questions: List[Dict[str, object]] = []
    covered_finding_ids: Set[str] = set()

    def _find_links(topic: str, linked_quote: Optional[str], q_text: str) -> Tuple[List[str], str, Optional[str]]:
        ids: List[str] = []
        f_type = "missing"
        verified_quote: Optional[str] = None
        if linked_quote:
            qm = verify_source_quote(original_request, linked_quote)
            if qm.verified:
                verified_quote = qm.matched_text
                for c in conflicts:
                    if _spans_overlap(qm.start_index, qm.end_index, c.statement_a_start, c.statement_a_end) or _spans_overlap(
                        qm.start_index, qm.end_index, c.statement_b_start, c.statement_b_end
                    ):
                        ids.append(c.id)
                        f_type = "conflict"
                for u in unclear:
                    if _spans_overlap(qm.start_index, qm.end_index, u.start_index, u.end_index):
                        ids.append(u.id)
                        if f_type != "conflict":
                            f_type = "unclear"

        query_tokens = _tokenize(f"{topic} {q_text}")
        if not ids:
            best_c = [(c, _jaccard(query_tokens, _tokenize(c.summary))) for c in conflicts]
            best_c = [pair for pair in best_c if pair[1] >= 0.35]
            if best_c:
                best_c.sort(key=lambda p: p[1], reverse=True)
                ids.append(best_c[0][0].id)
                f_type = "conflict"
                verified_quote = best_c[0][0].statement_a_quote
        if not ids:
            best_m = [(m, _jaccard(query_tokens, _tokenize(f"{m.topic} {m.suggested_question}"))) for m in missing]
            best_m = [pair for pair in best_m if pair[1] >= 0.3]
            if best_m:
                best_m.sort(key=lambda p: p[1], reverse=True)
                ids.append(best_m[0][0].id)
                f_type = "missing"
        if not ids:
            best_u = [
                (u, _jaccard(query_tokens, _tokenize(f"{u.requirement_text} {u.source_quote}")))
                for u in unclear
            ]
            best_u = [pair for pair in best_u if pair[1] >= 0.25]
            if best_u:
                best_u.sort(key=lambda p: p[1], reverse=True)
                ids.append(best_u[0][0].id)
                f_type = "unclear"
                verified_quote = best_u[0][0].source_quote

        return ids, f_type, verified_quote

    # Seed from AI questions first (filtered and linked).
    for q in ai_questions:
        q_text = q.question.strip()
        if not q_text:
            continue
        ids, f_type, v_quote = _find_links(q.linked_topic, q.linked_quote, q_text)
        # Ensure conflicts are always P1.
        priority: ClarificationPriority = "P1" if f_type == "conflict" else q.priority
        covered_finding_ids.update(ids)
        raw_questions.append(
            {
                "priority": priority,
                "question": q_text,
                "why_it_matters": q.why_it_matters.strip() or "Clarifies scope before implementation.",
                "linked_finding_ids": ids,
                "linked_finding_type": f_type,
                "linked_topic": q.linked_topic.strip() or "General clarification",
                "source_quote": v_quote,
            }
        )

    # Guarantee every conflict has a P1 question.
    for conflict in conflicts:
        if conflict.id in covered_finding_ids:
            continue
        raw_questions.append(
            {
                "priority": "P1",
                "question": conflict.clarification_question,
                "why_it_matters": conflict.explanation,
                "linked_finding_ids": [conflict.id],
                "linked_finding_type": "conflict",
                "linked_topic": conflict.summary,
                "source_quote": conflict.statement_a_quote,
            }
        )
        covered_finding_ids.add(conflict.id)

    # Guarantee every unclear item has a linked question.
    for item in unclear:
        if item.id in covered_finding_ids:
            continue
        is_deadline = item.category == "deadline" or bool(
            set(item.vague_terms_found) & {"asap", "as soon as possible", "quickly", "soon", "urgent", "urgently", "immediately"}
        )
        priority = "P1" if (is_deadline or item.related_conflict_ids) else "P2"
        q_text = item.suggested_question or (
            f"Could you clarify what you expect for '{item.source_quote}'?"
        )
        raw_questions.append(
            {
                "priority": priority,
                "question": q_text,
                "why_it_matters": item.unclear_reason or item.what_needs_clarification or "Clarifies an ambiguous client phrase.",
                "linked_finding_ids": [item.id],
                "linked_finding_type": "unclear",
                "linked_topic": item.requirement_text,
                "source_quote": item.source_quote,
            }
        )
        covered_finding_ids.add(item.id)

    # Guarantee every missing requirement has a linked question.
    for item in missing:
        if item.id in covered_finding_ids:
            continue
        raw_questions.append(
            {
                "priority": item.priority,
                "question": item.suggested_question,
                "why_it_matters": item.why_it_matters,
                "linked_finding_ids": [item.id],
                "linked_finding_type": "missing",
                "linked_topic": item.topic,
                "source_quote": None,
            }
        )
        covered_finding_ids.add(item.id)

    # Deduplicate near-identical questions, keeping the higher priority version and merging links.
    deduped: List[Dict[str, object]] = []
    for cand in sorted(raw_questions, key=lambda r: PRIORITY_ORDER[r["priority"]]):  # type: ignore[index]
        c_tokens = _tokenize(str(cand["question"]))
        matched_existing: Optional[Dict[str, object]] = None
        for existing in deduped:
            e_tokens = _tokenize(str(existing["question"]))
            if _jaccard(c_tokens, e_tokens) >= 0.65:
                matched_existing = existing
                break
        if matched_existing is not None:
            existing_links: List[str] = list(matched_existing["linked_finding_ids"])  # type: ignore[arg-type]
            for fid in cand["linked_finding_ids"]:  # type: ignore[attr-defined]
                if fid not in existing_links:
                    existing_links.append(fid)
            matched_existing["linked_finding_ids"] = existing_links
        else:
            deduped.append(cand)

    deduped.sort(key=lambda r: PRIORITY_ORDER[r["priority"]])  # type: ignore[index]
    result: List[ClarificationQuestion] = []
    for idx, row in enumerate(deduped, start=1):
        priority = row["priority"]  # type: ignore[assignment]
        result.append(
            ClarificationQuestion(
                id=f"Q-{idx:03d}",
                priority=priority,
                priority_label=PRIORITY_LABELS[priority],
                question=str(row["question"]),
                why_it_matters=str(row["why_it_matters"]),
                linked_finding_ids=list(row["linked_finding_ids"]),  # type: ignore[arg-type]
                linked_finding_type=row["linked_finding_type"],  # type: ignore[arg-type]
                linked_topic=str(row["linked_topic"]),
                source_quote=row["source_quote"],  # type: ignore[arg-type]
            )
        )
    return result


def build_deliverables_checklist(
    confirmed: Sequence[ValidatedRequirement],
    ai_candidates: Sequence[AICandidateRequirement],
    missing: Sequence[MissingRequirement],
    unclear: Sequence[ValidatedRequirement],
    original_request: str,
) -> List[DeliverableItem]:
    """Generate an actionable, deduplicated checklist strictly from validated Confirmed findings."""
    # Map normalized matched quotes from AI candidates to deliverable flags/titles.
    deliverable_hints: Dict[str, Tuple[bool, Optional[str]]] = {}
    for cand in ai_candidates:
        qm = verify_source_quote(original_request, cand.source_quote)
        if qm.verified:
            deliverable_hints[_normalize_key(qm.matched_text)] = (
                cand.is_deliverable_candidate,
                cand.deliverable_title.strip() if cand.deliverable_title else None,
            )

    checklist: List[DeliverableItem] = []
    seen_titles: Set[str] = set()

    for req in confirmed:
        # Strict gate: must be verified, confirmed, and NOT an exclusion or non-actionable constraint/deadline.
        if req.status != "confirmed" or not req.quote_verified or req.is_negation or req.category == "exclusion":
            continue

        hint_is_deliv, hint_title = deliverable_hints.get(_normalize_key(req.source_quote), (False, None))
        include = req.category in {"deliverable", "feature"} or (
            hint_is_deliv and req.category not in {"deadline", "constraint", "dependency", "responsibility"}
        )
        if not include:
            continue

        title = hint_title or req.requirement_text
        title_key = _normalize_key(title)
        if not title_key or title_key in seen_titles:
            continue
        seen_titles.add(title_key)

        # Link any related open missing or unclear items so users see what still needs clarification.
        req_tokens = _tokenize(f"{title} {req.requirement_text} {req.source_quote}") - GENERIC_LINKING_WORDS
        related_open_notes: List[str] = []
        for miss in missing:
            miss_tokens = _tokenize(miss.topic) - GENERIC_LINKING_WORDS
            if req_tokens and miss_tokens and len(req_tokens & miss_tokens) >= 1:
                related_open_notes.append(f"{miss.id}: {miss.topic}")
        for unc in unclear:
            if unc.related_conflict_ids or (
                req.vague_terms_found and set(req.vague_terms_found) & set(unc.vague_terms_found)
            ):
                related_open_notes.append(f"{unc.id}: {unc.source_quote}")

        needs_clarification = bool(related_open_notes) or req.needs_review
        clarification_note = (
            "Clarify before finalizing: " + "; ".join(dict.fromkeys(related_open_notes))
            if related_open_notes
            else (
                "; ".join(req.review_reasons)
                if req.needs_review and req.review_reasons
                else None
            )
        )

        checklist.append(
            DeliverableItem(
                id=f"DEL-{len(checklist) + 1:03d}",
                deliverable=title,
                related_requirement_id=req.id,
                description=f"{req.requirement_text} (Evidence: \"{req.source_quote}\")",
                source_quote=req.source_quote,
                status="Pending",
                needs_clarification=needs_clarification,
                clarification_note=clarification_note,
            )
        )

    return checklist


def _build_project_brief(
    payload: GeminiAnalysisPayload,
    confirmed: Sequence[ValidatedRequirement],
    unclear: Sequence[ValidatedRequirement],
    missing: Sequence[MissingRequirement],
    conflicts: Sequence[ConflictFinding],
    exclusions: Sequence[ValidatedRequirement],
    questions: Sequence[ClarificationQuestion],
    deliverables: Sequence[DeliverableItem],
) -> ProjectBrief:
    """Assemble all 15 structured brief sections strictly from validated data."""
    tbc = "To be confirmed"

    confirmed_non_excl = [r for r in confirmed if r.category != "exclusion" and not r.is_negation]
    objectives = [r for r in confirmed_non_excl if r.category == "objective"]
    functional = [r for r in confirmed_non_excl if r.category in {"feature", "deliverable", "expectation", "content"}]
    constraints = [r for r in confirmed_non_excl if r.category in {"constraint", "deadline", "dependency"}]
    responsibilities = [r for r in confirmed_non_excl if r.category == "responsibility"]
    acceptance = [
        r
        for r in confirmed_non_excl
        if re.search(r"\b(?:acceptance|definition of done|sign[- ]?off|success criteria|pass|verified by)\b", r.source_quote, re.IGNORECASE)
    ]

    project_title = payload.project_title.strip() or tbc
    if payload.project_overview.strip():
        project_overview = payload.project_overview.strip()
    elif confirmed_non_excl:
        project_overview = (
            f"Grounded summary based on {len(confirmed_non_excl)} confirmed requirement(s), "
            f"{len(unclear)} unclear item(s), and {len(missing)} missing detail(s)."
        )
    else:
        project_overview = tbc

    if objectives:
        project_objective = "; ".join(r.requirement_text for r in objectives)
    elif payload.project_objective.strip() and payload.project_objective.strip().lower() != tbc.lower():
        # Keep only if at least one confirmed non-exclusion exists supporting it; otherwise TBC.
        project_objective = tbc
    else:
        project_objective = tbc

    confirmed_scope = (
        "; ".join(r.requirement_text for r in confirmed_non_excl) if confirmed_non_excl else tbc
    )
    confirmed_req_lines = (
        [f"[{r.id}] {r.requirement_text} (Evidence: \"{r.source_quote}\")" for r in confirmed_non_excl]
        if confirmed_non_excl
        else [tbc]
    )
    unclear_lines = (
        [
            f"[{r.id}] \"{r.source_quote}\" — {r.unclear_reason or 'Clarification required'}"
            for r in unclear
        ]
        if unclear
        else ["None identified"]
    )
    missing_lines = (
        [f"[{m.id}] {m.topic}: {tbc} ({m.reason_relevant})" for m in missing]
        if missing
        else ["None identified"]
    )
    functional_lines = (
        [f"[{r.id}] {r.requirement_text} (Evidence: \"{r.source_quote}\")" for r in functional]
        if functional
        else [tbc]
    )
    deliverable_lines = (
        [f"[{d.id}] {d.deliverable} (Linked: {d.related_requirement_id})" for d in deliverables]
        if deliverables
        else [tbc]
    )
    constraint_lines = (
        [f"[{r.id}] {r.requirement_text} (Evidence: \"{r.source_quote}\")" for r in constraints]
        if constraints
        else [tbc]
    )
    responsibility_lines = (
        [f"[{r.id}] {r.requirement_text} (Evidence: \"{r.source_quote}\")" for r in responsibilities]
        if responsibilities
        else [tbc]
    )
    acceptance_lines = (
        [f"[{r.id}] {r.requirement_text} (Evidence: \"{r.source_quote}\")" for r in acceptance]
        if acceptance
        else [tbc]
    )
    question_lines = (
        [f"[{q.id} | {q.priority} – {q.priority_label}] {q.question}" for q in questions]
        if questions
        else ["No open clarification questions"]
    )
    exclusion_lines = (
        [f"[{r.id}] {r.requirement_text} (Evidence: \"{r.source_quote}\")" for r in exclusions]
        if exclusions
        else ["None explicitly stated"]
    )

    pending_lines: List[str] = []
    for c in conflicts:
        pending_lines.append(f"[{c.id} | CONFLICT] {c.summary} — Resolve before starting work.")
    for r in unclear:
        pending_lines.append(f"[{r.id} | UNCLEAR] Clarify \"{r.source_quote}\": {r.what_needs_clarification or tbc}")
    for m in missing:
        if m.priority == "P1":
            pending_lines.append(f"[{m.id} | MISSING P1] {m.topic}: {tbc}")
    if not pending_lines:
        pending_lines = [tbc]

    section_status: Dict[str, str] = {
        "project_title": "grounded" if project_title != tbc else "tbc",
        "project_overview": "grounded" if project_overview != tbc else "tbc",
        "project_objective": "grounded" if project_objective != tbc else "tbc",
        "confirmed_scope": "grounded" if confirmed_scope != tbc else "tbc",
        "confirmed_requirements": "grounded" if confirmed_non_excl else "tbc",
        "unclear_requirements": "grounded" if unclear else "tbc",
        "missing_information": "tbc" if missing else "grounded",
        "functional_requirements": "grounded" if functional else "tbc",
        "deliverables": "grounded" if deliverables else "tbc",
        "constraints": "grounded" if constraints else "tbc",
        "responsibilities": "grounded" if responsibilities else "tbc",
        "acceptance_criteria": "grounded" if acceptance else "tbc",
        "clarification_questions": "grounded" if questions else "tbc",
        "scope_exclusions": "grounded" if exclusions else "tbc",
        "pending_decisions": "grounded" if (conflicts or unclear or any(m.priority == "P1" for m in missing)) else "tbc",
    }

    return ProjectBrief(
        project_title=project_title,
        project_overview=project_overview,
        project_objective=project_objective,
        confirmed_scope=confirmed_scope,
        confirmed_requirements=confirmed_req_lines,
        unclear_requirements=unclear_lines,
        missing_information=missing_lines,
        functional_requirements=functional_lines,
        deliverables=deliverable_lines,
        constraints=constraint_lines,
        responsibilities=responsibility_lines,
        acceptance_criteria=acceptance_lines,
        clarification_questions=question_lines,
        scope_exclusions=exclusion_lines,
        pending_decisions=pending_lines,
        section_status=section_status,  # type: ignore[arg-type]
    )


def validate_and_build_response(
    original_request: str,
    payload: GeminiAnalysisPayload,
    model_used: str,
) -> AnalysisResponse:
    """Run the full independent backend validation pipeline on Gemini's structured payload."""
    notices: List[ValidationNotice] = []
    rejected_findings: List[RejectedFinding] = []

    conflicts = _merge_and_validate_conflicts(original_request, payload.conflicts, notices)
    confirmed, unclear, reclassified_count = _validate_requirements(
        original_request, payload.candidate_requirements, conflicts, notices, rejected_findings
    )
    exclusions = [r for r in confirmed if r.category == "exclusion" or r.is_negation]
    missing = _validate_missing_requirements(payload.missing_requirements, confirmed)
    questions = _build_clarification_questions(
        original_request, payload.clarification_questions, unclear, missing, conflicts
    )
    deliverables = build_deliverables_checklist(
        confirmed, payload.candidate_requirements, missing, unclear, original_request
    )
    project_brief = _build_project_brief(
        payload, confirmed, unclear, missing, conflicts, exclusions, questions, deliverables
    )

    p1_count = sum(1 for q in questions if q.priority == "P1")
    p2_count = sum(1 for q in questions if q.priority == "P2")
    p3_count = sum(1 for q in questions if q.priority == "P3")
    human_review_count = sum(1 for r in confirmed if r.needs_review) + len(unclear) + len(conflicts)

    metrics = SummaryMetrics(
        confirmed_count=len(confirmed),
        unclear_count=len(unclear),
        missing_count=len(missing),
        exclusion_count=len(exclusions),
        conflict_count=len(conflicts),
        questions_count=len(questions),
        p1_count=p1_count,
        p2_count=p2_count,
        p3_count=p3_count,
        deliverables_count=len(deliverables),
        reclassified_count=reclassified_count,
        rejected_unverified_count=len(rejected_findings),
        human_review_required_count=human_review_count,
    )

    return AnalysisResponse(
        analysis_id=f"BR-{uuid.uuid4().hex[:8].upper()}",
        analyzed_at=datetime.now(timezone.utc).isoformat(),
        model_used=model_used,
        original_request=original_request,
        character_count=len(original_request),
        project_domain=payload.project_domain.strip() or "other",
        summary_metrics=metrics,
        confirmed_requirements=confirmed,
        unclear_requirements=unclear,
        missing_requirements=missing,
        conflicts=conflicts,
        exclusions=exclusions,
        clarification_questions=questions,
        deliverables_checklist=deliverables,
        project_brief=project_brief,
        validation_notices=notices,
        rejected_findings=rejected_findings,
    )
