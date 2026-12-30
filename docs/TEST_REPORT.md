# BriefReady — Verification & Automated Test Report

**Test Date:** 2026-12-29  
**Environment:** Windows, Python 3.10.10, Node.js v24.15.0, Vite 6.4.6, pytest 8.4.2, `google-genai` 1.75.0  
**Note:** Every result below was actually executed during this audit and repair pass. No unmeasured accuracy percentages or user studies are claimed.

---

## 1. Automated Backend Test Suite (`pytest`)

**Command executed:**
```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests\test_backend.py -v
```

**Actual result:** `39 passed, 2 warnings in 6.53s` (exit code `0`).

*(Both warnings originate from upstream `fastapi` / `starlette` deprecation notices inside the packages, not from BriefReady application code.)*

### Coverage Summary

| # | Scenario / Requirement | Test Function(s) | Result |
| --- | --- | --- | --- |
| 1 | Meta & health endpoints (`GET /`, `GET /health`) | `test_root_and_health_endpoints` | PASSED |
| 2 | Empty, whitespace, and < 10 char rejection (`422`) | `test_input_validation_rejects_empty_and_short` (5 cases) | PASSED |
| 3 | Long input boundary (> 5,000 rejected, exact 5,000 accepted) | `test_input_validation_rejects_over_5000_chars`, `test_input_validation_allows_exact_5000_chars` | PASSED |
| 4 | Exact & whitespace/case-normalized quote matching preserving original text | `test_quote_matching_exact_and_normalized_whitespace_case`, `test_quote_matching_rejects_invented_or_empty_quote` | PASSED |
| 5 | Unsupported Confirmed finding rejected (never shown as Confirmed or deliverable) | `test_unsupported_confirmed_finding_is_rejected_not_shown_as_confirmed` | PASSED |
| 6 | Explicit exclusions & negation handling (never added to deliverables) | `test_negation_and_exclusion_handling` | PASSED |
| 7 | Tentative & vague Confirmed statements demoted to Unclear | `test_tentative_and_vague_confirmed_findings_demoted_to_unclear` | PASSED |
| 8 | Conflicting statements detected (deterministic + AI quote check), demoted, P1 question generated | `test_conflict_detection_demotes_confirmed_and_generates_p1_question`, `test_ai_conflict_with_unverified_quote_is_ignored` | PASSED |
| 9 | Bakery mixed-certainty scenario & deliverables checklist clarification linking | `test_bakery_scenario_end_to_end_and_deliverables_linking` | PASSED |
| 10 | Unusual non-website project (no forced website-specific missing gaps) | `test_unusual_non_website_project_has_no_forced_website_gaps` | PASSED |
| 11 | Confirmed deadline suppresses redundant missing deadline | `test_confirmed_deadline_filters_redundant_missing_deadline` | PASSED |
| 12 | Very short vague request (deterministic vague-term safety net) | `test_very_short_vague_request_auto_detects_vague_terms` | PASSED |
| 13 | Detailed request with mixed certainty (confirmed + exclusion + tentative + vague) | `test_detailed_project_request_with_mixed_certainty` | PASSED |
| 14 | Missing `GEMINI_API_KEY` returns `503 MISSING_API_KEY` | `test_missing_api_key_returns_503` | PASSED |
| 15 | Invalid AI JSON returns `502 INVALID_AI_JSON` | `test_invalid_ai_json_raises_invalid_ai_output` | PASSED |
| 16 | Invalid AI Pydantic schema returns `502 INVALID_AI_SCHEMA` | `test_invalid_ai_schema_raises_invalid_ai_output` | PASSED |
| 17 | AI service outage & empty output error handling | `test_ai_service_failure_and_empty_output` | PASSED |
| 18 | AI timeout error returns `504 AI_TIMEOUT` | `test_ai_timeout_returns_504` | PASSED |
| 19 | Code-fenced JSON parsing round-trip | `test_valid_mocked_llm_roundtrip_parses_code_fenced_json` | PASSED |
| 20 | Gemini API errors (400 invalid key, 401, 403, 429 quota, 404 model, 503 unavailable) with secret-redaction check | `test_gemini_api_error_mapping_hides_secrets` (6 cases) | PASSED |
| 21 | Gemini network failure & safety-blocked `response.text` `ValueError` | `test_gemini_network_error_and_blocked_response_text` | PASSED |
| 22 | Regression: bank account details + no login does not trigger false conflict | `test_no_false_conflict_on_bank_account_and_no_login` | PASSED |
| 23 | Regression: generic words (`website`, `page`) do not falsely flag unrelated deliverables | `test_generic_words_do_not_falsely_flag_deliverable_clarification` | PASSED |
| 24 | `/health` independent of Gemini (`{"status": "ok"}`) & `/health/ai` readiness (no secret leak) | `test_health_independent_of_gemini_and_ai_readiness_endpoint` | PASSED |
| 25 | `/health/ai?verify=true` metadata check success & `400` invalid key handling | `test_health_ai_verify_metadata_error_and_success` | PASSED |
| 26 | CORS allows alternate local dev port (`http://localhost:5174`) | `test_cors_allows_alternate_dev_port` | PASSED |
| 27 | Dual-mounted `/api/*` routes match root routes for Vercel Services | `test_api_prefix_routes_match_root_routes` | PASSED |

---

## 2. Frontend Production Build

**Command executed:**
```powershell
npm.cmd --prefix frontend run build
```

**Actual result:** Exit code `0`, `1608 modules transformed`, built in `11.36s`:
- `dist/index.html` — `1.08 kB` (gzip `0.60 kB`)
- `dist/assets/index-DDlvCh0-.css` — `39.71 kB` (gzip `7.74 kB`)
- `dist/assets/index-CfIImzXp.js` — `259.00 kB` (gzip `72.94 kB`)

---

## 3. Live FastAPI Server, CORS & Gemini API Verification

Started `uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8015`, probed all endpoints with `httpx`, asserted the API key never appeared in any response, and stopped the server cleanly.

| Check | Status | Actual Response / Summary |
| --- | --- | --- |
| `GET /` | `200` | `BriefReady API` |
| `GET /health` | `200` | `status: 'ok'`, `gemini_configured: True`, `model: 'gemini-3-flash-preview'` |
| `OPTIONS /analyze` (`Origin: http://localhost:5173`) | `200` | `access-control-allow-origin: http://localhost:5173` |
| `OPTIONS /analyze` (`Origin: http://127.0.0.1:5173`) | `200` | `access-control-allow-origin: http://127.0.0.1:5173` |
| `POST /analyze` (empty `""`) | `422` | Rejected (`VALIDATION_ERROR`) |
| `POST /analyze` (`"short"`) | `422` | Rejected (`VALIDATION_ERROR`) |
| `POST /analyze` (`5001` chars) | `422` | Rejected (`VALIDATION_ERROR`) |
| `POST /analyze` (live bakery request) | `200` (`17.29 s`) | Confirmed: `3` (`website for my bakery`, `menu page`, `enquiry form`); Unclear: `4` (`modern`, `simple`, `user-friendly`, `ASAP`); Missing: `4` (`Menu Content`, `Enquiry Form Fields`, `Hosting and Domain`, `Branding Assets`); Deliverables: `3` (`Bakery Website` clear, `Menu Page` & `Enquiry Form` flagged for clarification); Rejected: `0` |
| `POST /analyze` (live conflict + exclusion) | `200` | Conflicts: `1` (`Contradictory payment functionality instructions`); Exclusions: `1` (`No login required`); Confirmed: `2`; Unclear: `2`; Deliverables: `1` (conflicting/excluded items kept out of deliverables); Rejected: `0` |

### Model Compatibility Note
- `gemini-2.5-flash` and `gemini-2.5-flash-lite` returned `404` (`no longer available to new users`).
- `gemini-3.5-flash-lite` returned a temporary `503` high-demand error during earlier probing.
- Default model is `gemini-3-flash-preview`, verified live with `BriefReady`'s full `GeminiAnalysisPayload` structured JSON schema.

---

## 4. Live Vercel Production Verification (`https://briefready-murex-tau.vercel.app/`)

Verified live on `2026-12-30` after deploying commit `c9e7afa` with `GEMINI_API_KEY` configured in Vercel Environment Variables:

| Check | Status | Actual Result |
| --- | --- | --- |
| `GET /` | `200` | Frontend served cleanly |
| `GET /api/health` | `200` | `{'status': 'ok'}` |
| `GET /api/health/ai` | `200` | `status: 'configured'`, `configured: True` (no key leaked) |
| `GET /api/health/ai?verify=true` | `200` | `verified: True` (`gemini-3-flash-preview` reachable and ready) |
| `POST /api/analyze` (bakery request) | `200` (`13.09 s`) | Confirmed: `3` (`website for my bakery`, `menu page`, `enquiry form`); Unclear: `4` (`modern`, `simple`, `user-friendly`, `ASAP`); Missing: `4` (`Menu Content`, `Enquiry Form Fields`, `Visual Assets`, `Hosting and Domain`); Deliverables: `3`; Questions: `8` (`P1: 1`, `P2: 6`, `P3: 1`); Rejected: `0`; API key absent |

## 5. Not Verified Here

- **Interactive browser click-through of the live Vercel UI:** Performed API-level end-to-end verification above; click through the tabs in your browser on https://briefready-murex-tau.vercel.app/ to confirm visual rendering.

---

## 5. Reminder on Human Review

A valid quotation confirms only that the phrase exists in the original client request. It does not guarantee that the AI interpreted the meaning correctly. Human review remains essential before quoting, committing scope, or beginning development.
