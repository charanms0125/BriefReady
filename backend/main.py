"""FastAPI entry point for BriefReady — AI-Powered Project Requirement Clarification Platform."""

from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import List

from dotenv import load_dotenv
from fastapi import APIRouter, FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from analyzer import (
    AnalyzerError,
    analyze_request,
    check_ai_readiness,
)
from schemas import AIHealthResponse, AnalysisResponse, AnalyzeRequest, HealthResponse

_ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=_ENV_PATH, override=False)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("briefready.api")

APP_VERSION = "1.0.0"


def _is_loopback_origin(origin: str) -> bool:
    return origin.startswith("http://localhost") or origin.startswith("http://127.0.0.1")


def _get_cors_settings() -> tuple[List[str], str | None]:
    raw = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip() and item.strip() != "*"]
    if not origins:
        origins = ["http://localhost:5173", "http://127.0.0.1:5173"]

    env_name = (os.getenv("APP_ENV") or os.getenv("ENVIRONMENT") or "development").strip().lower()
    # Allow alternate Vite dev ports (e.g., 5174, 5175) ONLY in local development when
    # configured origins are loopback addresses. Never use a wildcard in production.
    allow_origin_regex = (
        r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$"
        if env_name != "production" and all(_is_loopback_origin(o) for o in origins)
        else None
    )
    return origins, allow_origin_regex


_ALLOWED_ORIGINS, _ALLOW_ORIGIN_REGEX = _get_cors_settings()

app = FastAPI(
    title="BriefReady API",
    description=(
        "AI-Powered Project Requirement Clarification Platform developed by Charan M S. "
        "Converts unstructured client requests into evidence-based, editable project briefs."
    ),
    version=APP_VERSION,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_origin_regex=_ALLOW_ORIGIN_REGEX,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """Return concise, human-readable 422 validation errors."""
    messages = []
    for err in exc.errors():
        raw_msg = str(err.get("msg", "Invalid input."))
        # Strip Pydantic's "Value error, " prefix for cleaner UI feedback.
        clean_msg = raw_msg.replace("Value error, ", "").strip()
        messages.append(clean_msg)
    return JSONResponse(
        status_code=422,
        content={
            "error_code": "VALIDATION_ERROR",
            "detail": " ".join(messages) or "Invalid request payload.",
        },
    )


@app.exception_handler(AnalyzerError)
async def analyzer_exception_handler(_request: Request, exc: AnalyzerError) -> JSONResponse:
    """Return clean structured errors for Gemini, timeout, or schema failures."""
    logger.warning("AnalyzerError [%s] (%s): %s", exc.error_code, exc.status_code, exc.message)
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error_code": exc.error_code,
            "detail": exc.message,
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    """Prevent internal stack traces or secrets from leaking to clients."""
    logger.exception("Unhandled error in BriefReady API: %s", type(exc).__name__)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error_code": "INTERNAL_SERVER_ERROR",
            "detail": (
                "An unexpected server error occurred. Your original request has been preserved; "
                "please retry."
            ),
        },
    )


api_router = APIRouter()


@api_router.get("/", tags=["Meta"])
async def root() -> dict:
    """Basic API metadata endpoint."""
    return {
        "name": "BriefReady API",
        "description": "AI-Powered Project Requirement Clarification Platform",
        "developer": "Charan M S",
        "version": APP_VERSION,
        "endpoints": {
            "health": "/health",
            "ai_health": "/health/ai",
            "analyze": "/analyze",
            "docs": "/docs",
        },
    }


@api_router.get("/health", response_model=HealthResponse, tags=["Meta"])
async def health() -> HealthResponse:
    """Lightweight backend liveness endpoint; never depends on Gemini API availability."""
    return HealthResponse(status="ok")


@api_router.get("/health/ai", response_model=AIHealthResponse, tags=["Meta"])
async def health_ai(verify: bool = False) -> AIHealthResponse:
    """Report Gemini AI configuration/readiness separately from backend liveness.

    Pass `?verify=true` only on explicit user checks to run a free metadata lookup
    without generating LLM tokens or exposing secrets.
    """
    return await check_ai_readiness(verify=verify)


@api_router.post("/analyze", response_model=AnalysisResponse, tags=["Analysis"])
async def analyze(payload: AnalyzeRequest) -> AnalysisResponse:
    """Analyze a client request and return a validated, evidence-backed clarification report."""
    # Pass payload.request_text verbatim so original wording is never mutated.
    return await analyze_request(original_request=payload.request_text)


# Mount at both root (local dev / Render) and /api (Vercel Services single-domain routing).
app.include_router(api_router)
app.include_router(api_router, prefix="/api")
