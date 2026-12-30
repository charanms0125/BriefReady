"""Google Gemini API integration and analysis orchestration for BriefReady."""

from __future__ import annotations

import asyncio
import json
import os
from pathlib import Path
from typing import Callable, Optional

from dotenv import load_dotenv
from pydantic import ValidationError

from prompts import SYSTEM_INSTRUCTION, build_analysis_prompt
from schemas import AIHealthResponse, AnalysisResponse, GeminiAnalysisPayload
from validator import validate_and_build_response

# Load backend/.env if present without overriding explicitly configured OS environment vars.
_ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=_ENV_PATH, override=False)

DEFAULT_MODEL = "gemini-3-flash-preview"
DEFAULT_TIMEOUT_SECONDS = 45.0
_PLACEHOLDER_KEYS = {
    "",
    "your_gemini_api_key_here",
    "your_api_key_here",
    "REPLACE_WITH_YOUR_KEY",
}


class AnalyzerError(Exception):
    """Base error with HTTP status mapping for API responses."""

    def __init__(self, message: str, status_code: int = 500, error_code: str = "ANALYZER_ERROR"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


class MissingAPIKeyError(AnalyzerError):
    """Raised when GEMINI_API_KEY is missing or still set to a placeholder."""

    def __init__(self) -> None:
        super().__init__(
            message=(
                "Gemini API key is not configured. Create backend/.env from "
                "backend/.env.example and set a valid GEMINI_API_KEY before running analysis."
            ),
            status_code=503,
            error_code="MISSING_API_KEY",
        )


class UpstreamAIServiceError(AnalyzerError):
    """Raised when the Gemini API rejects or fails the request."""

    def __init__(self, message: str, status_code: int = 502, error_code: str = "AI_SERVICE_ERROR"):
        super().__init__(message=message, status_code=status_code, error_code=error_code)


class AITimeoutError(AnalyzerError):
    """Raised when the Gemini API does not respond within the configured timeout."""

    def __init__(self, timeout_seconds: float) -> None:
        super().__init__(
            message=(
                f"Requirement analysis timed out after {int(timeout_seconds)} seconds. "
                "Please try again."
            ),
            status_code=504,
            error_code="AI_TIMEOUT",
        )


class InvalidAIOutputError(AnalyzerError):
    """Raised when the Gemini response is empty, malformed JSON, or fails schema validation."""

    def __init__(self, message: str, error_code: str = "INVALID_AI_OUTPUT") -> None:
        super().__init__(message=message, status_code=502, error_code=error_code)


def get_gemini_api_key() -> Optional[str]:
    """Read GEMINI_API_KEY from environment, treating placeholders as unset."""
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if key in _PLACEHOLDER_KEYS:
        return None
    return key


def get_gemini_model() -> str:
    """Return configured Gemini model name."""
    return os.getenv("GEMINI_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL


def get_timeout_seconds() -> float:
    """Return configured Gemini timeout in seconds."""
    raw = os.getenv("GEMINI_TIMEOUT_SECONDS", str(DEFAULT_TIMEOUT_SECONDS)).strip()
    try:
        value = float(raw)
        return max(5.0, min(value, 120.0))
    except ValueError:
        return DEFAULT_TIMEOUT_SECONDS


def is_gemini_configured() -> bool:
    """Check whether a non-placeholder GEMINI_API_KEY is available."""
    return get_gemini_api_key() is not None


def _check_gemini_metadata_sync(api_key: str, model: str, timeout_seconds: float) -> AIHealthResponse:
    """Verify Gemini key and model availability via lightweight metadata lookup (no token generation)."""
    from google import genai
    from google.genai import errors as genai_errors
    from google.genai import types

    timeout_ms = int(min(timeout_seconds, 10.0) * 1000)
    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=timeout_ms),
    )

    try:
        client.models.get(model=model)
    except genai_errors.APIError as exc:
        code = getattr(exc, "code", None)
        status_text = str(getattr(exc, "status", "") or "").lower()
        msg_text = str(getattr(exc, "message", "") or "").lower()
        combined = f"{status_text} {msg_text}"

        if (
            code in (401, 403)
            or (code == 400 and ("api key" in combined or "api_key_invalid" in combined or "invalid key" in combined))
        ):
            return AIHealthResponse(
                status="error",
                configured=True,
                verified=True,
                model=model,
                error_code="AI_AUTH_FAILED",
                message="Gemini API authentication failed (invalid, expired, or unauthorized key).",
            )
        if code == 429 or "quota" in combined or "resource_exhausted" in combined:
            return AIHealthResponse(
                status="unavailable",
                configured=True,
                verified=True,
                model=model,
                error_code="AI_RATE_LIMITED",
                message="Gemini API quota or rate limit is currently exceeded.",
            )
        if code == 404:
            return AIHealthResponse(
                status="error",
                configured=True,
                verified=True,
                model=model,
                error_code="AI_MODEL_NOT_FOUND",
                message=f"Configured Gemini model '{model}' was not found or is unavailable for this key.",
            )
        return AIHealthResponse(
            status="unavailable",
            configured=True,
            verified=True,
            model=model,
            error_code="AI_SERVICE_ERROR",
            message="Gemini AI service is currently unavailable.",
        )
    except Exception as exc:
        err_name = type(exc).__name__.lower()
        return AIHealthResponse(
            status="unavailable",
            configured=True,
            verified=True,
            model=model,
            error_code="AI_TIMEOUT" if "timeout" in err_name else "AI_NETWORK_ERROR",
            message=(
                "Gemini readiness check timed out."
                if "timeout" in err_name
                else "Could not reach the Gemini API service."
            ),
        )

    return AIHealthResponse(
        status="configured",
        configured=True,
        verified=True,
        model=model,
        error_code=None,
        message=f"Gemini AI is reachable and model '{model}' is ready.",
    )


async def check_ai_readiness(verify: bool = False) -> AIHealthResponse:
    """Safely report Gemini configuration status, optionally running a free metadata lookup."""
    model = get_gemini_model()
    api_key = get_gemini_api_key()
    if not api_key:
        return AIHealthResponse(
            status="not_configured",
            configured=False,
            verified=False,
            model=model,
            error_code="MISSING_API_KEY",
            message="GEMINI_API_KEY is not configured in backend/.env.",
        )

    if not verify:
        return AIHealthResponse(
            status="configured",
            configured=True,
            verified=False,
            model=model,
            error_code=None,
            message=f"Gemini API key is configured (model: {model}). Click AI status to verify live access.",
        )

    timeout_seconds = get_timeout_seconds()
    try:
        return await asyncio.wait_for(
            asyncio.to_thread(_check_gemini_metadata_sync, api_key, model, timeout_seconds),
            timeout=12.0,
        )
    except asyncio.TimeoutError:
        return AIHealthResponse(
            status="unavailable",
            configured=True,
            verified=True,
            model=model,
            error_code="AI_TIMEOUT",
            message="Gemini readiness check timed out.",
        )


def _call_gemini_sync(original_request: str, api_key: str, model: str, timeout_seconds: float) -> str:
    """Execute synchronous structured-output generation using the official google-genai SDK."""
    from google import genai
    from google.genai import errors as genai_errors
    from google.genai import types

    timeout_ms = int(timeout_seconds * 1000)
    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=timeout_ms),
    )

    try:
        response = client.models.generate_content(
            model=model,
            contents=build_analysis_prompt(original_request),
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                response_mime_type="application/json",
                response_schema=GeminiAnalysisPayload,
                temperature=0.1,
            ),
        )
    except genai_errors.APIError as exc:
        code = getattr(exc, "code", None)
        status_text = str(getattr(exc, "status", "") or "").lower()
        msg_text = str(getattr(exc, "message", "") or "").lower()
        combined = f"{status_text} {msg_text}"

        if code == 429 or "quota" in combined or "resource_exhausted" in combined or "rate limit" in combined:
            raise UpstreamAIServiceError(
                "Gemini API rate limit or quota exceeded. Please wait briefly or check your quota and retry.",
                status_code=503,
                error_code="AI_RATE_LIMITED",
            ) from exc
        if (
            code in (401, 403)
            or (code == 400 and ("api key" in combined or "api_key_invalid" in combined or "invalid key" in combined))
        ):
            raise UpstreamAIServiceError(
                "Gemini API authentication failed (invalid, expired, or unauthorized key). Please verify GEMINI_API_KEY in backend/.env.",
                status_code=503,
                error_code="AI_AUTH_FAILED",
            ) from exc
        if code == 503 or "unavailable" in status_text:
            raise UpstreamAIServiceError(
                f"Gemini model '{model}' is temporarily experiencing high demand. Please retry in a few seconds.",
                status_code=503,
                error_code="AI_TEMPORARILY_UNAVAILABLE",
            ) from exc
        if code == 404:
            raise UpstreamAIServiceError(
                f"Configured Gemini model '{model}' was not found or is unavailable for this API key. Check GEMINI_MODEL in backend/.env.",
                status_code=502,
                error_code="AI_MODEL_NOT_FOUND",
            ) from exc
        raise UpstreamAIServiceError(
            "The AI analysis service returned an error. Your original request has been preserved; please retry.",
            status_code=502,
            error_code="AI_SERVICE_ERROR",
        ) from exc
    except TimeoutError as exc:
        raise AITimeoutError(timeout_seconds) from exc
    except Exception as exc:
        # Handle httpx/network errors gracefully without leaking internal traces or keys.
        err_name = type(exc).__name__.lower()
        if "timeout" in err_name:
            raise AITimeoutError(timeout_seconds) from exc
        raise UpstreamAIServiceError(
            "Could not reach the Gemini API. Check your internet connection and retry.",
            status_code=503,
            error_code="AI_NETWORK_ERROR",
        ) from exc

    try:
        text = getattr(response, "text", None)
    except ValueError as exc:
        raise InvalidAIOutputError(
            "The AI response was blocked or contained no readable text. Please revise the input or retry.",
            error_code="EMPTY_AI_RESPONSE",
        ) from exc
    if not text or not text.strip():
        raise InvalidAIOutputError(
            "The AI service returned an empty response. Your original request is preserved; please retry.",
            error_code="EMPTY_AI_RESPONSE",
        )
    return text.strip()


def parse_ai_payload(raw_json_text: str) -> GeminiAnalysisPayload:
    """Parse raw model JSON text and strictly validate against GeminiAnalysisPayload."""
    cleaned = raw_json_text.strip()
    # Strip accidental markdown code fences if a model emits them despite JSON MIME type.
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()

    try:
        parsed_obj = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise InvalidAIOutputError(
            "The AI service returned malformed JSON that could not be parsed. Please retry.",
            error_code="INVALID_AI_JSON",
        ) from exc

    if not isinstance(parsed_obj, dict):
        raise InvalidAIOutputError(
            "The AI service returned an unexpected JSON structure (expected an object). Please retry.",
            error_code="INVALID_AI_SCHEMA",
        )

    try:
        return GeminiAnalysisPayload.model_validate(parsed_obj)
    except ValidationError as exc:
        raise InvalidAIOutputError(
            "The AI response did not match the required structured schema and was rejected. Please retry.",
            error_code="INVALID_AI_SCHEMA",
        ) from exc


async def analyze_request(
    original_request: str,
    llm_callable: Optional[Callable[[str, str, str, float], str]] = None,
) -> AnalysisResponse:
    """Orchestrate AI extraction, schema validation, and deterministic evidence verification.

    Args:
        original_request: Exact unaltered client request text (already validated for length).
        llm_callable: Optional injection hook used by automated unit tests.
    """
    model = get_gemini_model()
    timeout_seconds = get_timeout_seconds()

    if llm_callable is None:
        api_key = get_gemini_api_key()
        if not api_key:
            raise MissingAPIKeyError()
        caller = _call_gemini_sync
    else:
        api_key = "test-injected-key"
        caller = llm_callable

    try:
        raw_text = await asyncio.wait_for(
            asyncio.to_thread(caller, original_request, api_key, model, timeout_seconds),
            timeout=timeout_seconds + 2.0,
        )
    except asyncio.TimeoutError as exc:
        raise AITimeoutError(timeout_seconds) from exc

    if not raw_text or not raw_text.strip():
        raise InvalidAIOutputError(
            "The AI service returned an empty response. Your original request is preserved; please retry.",
            error_code="EMPTY_AI_RESPONSE",
        )

    payload = parse_ai_payload(raw_text)
    return validate_and_build_response(
        original_request=original_request,
        payload=payload,
        model_used=model,
    )
