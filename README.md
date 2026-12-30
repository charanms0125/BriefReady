# BriefReady — AI-Powered Project Requirement Clarification Platform

**Developer:** Charan M S (Founder & Sole Project Developer)  
**Type:** AI-Powered Project Requirement Clarification Platform

---

## 1. Project Introduction

**BriefReady** converts unstructured, ambiguous, or incomplete client project requests into structured, evidence-based, editable project briefs.

**Core Product Principle:** BriefReady supports clarification; it does **not** silently complete the client's requirements. It never invents features, dates, budgets, or responsibilities, and never labels an assumption as a confirmed requirement.

Every finding is classified transparently into:

1. **Confirmed Requirements** — explicitly stated, specific, and backed by a verified verbatim quotation from the original request.
2. **Unclear Requirements** — mentioned in the request but subjective, vague, tentative, conditional, or conflicting.
3. **Missing Requirements** — domain-relevant planning information not supplied by the client, always marked **`To be confirmed`**.

> **Important Note:** Human review remains essential. A verified quotation confirms that the wording exists in the original request, not that the AI interpretation is complete or error-free.

---

## 2. Problem Statement

Clients frequently describe projects using vague, incomplete, or contradictory wording such as *"modern"*, *"simple"*, *"user-friendly"*, or *"ASAP"*. This leads to misaligned expectations, scope creep, missed deadlines, and costly rework. Generic AI tools often worsen the problem by filling in missing requirements with unverified guesses.

---

## 3. Objectives

- Preserve the client's exact original request as an immutable evidence reference.
- Extract structured candidate requirements across 10 categories (objectives, deliverables, features, constraints, deadlines, dependencies, responsibilities, content, expectations, and scope exclusions).
- Independently verify every AI-cited quotation in Python before accepting any requirement as **Confirmed**.
- Detect explicit exclusions/negations, tentative/conditional wording, vague/subjective terms, and contradictory statements.
- Generate domain-aware missing-information gaps without forcing website-specific questions onto unrelated projects.
- Generate deduplicated, prioritised clarification questions (**P1 Essential**, **P2 Important**, **P3 Optional**).
- Build an actionable deliverables checklist strictly from validated Confirmed non-exclusion requirements.
- Produce an editable 15-section project brief where every user edit is clearly tagged **`USER EDITED`**.
- Support copying and exporting reviewed briefs to Markdown (`.md`), plain text (`.txt`), and print-ready PDF.

---

## 4. Features

- **Landing Page** — Product overview, problem vs solution, 5-step workflow, core capabilities, illustrative example breakdown, live API health indicator, and direct entry to the workspace.
- **Request Input & Preservation** — Accepts 10 to 5,000 characters, rejects empty/short/oversized inputs, shows a live character counter, provides a one-click bakery example request, and locks the unaltered original request as the evidence panel.
- **Evidence-Verified Classification Engine** — Backend checks exact and whitespace/case-normalized quotes (displaying original wording unaltered), tracks character positions (`start_index` / `end_index`), rejects unverified quotes into an audit log, and demotes tentative, vague, or conflicting claims to Unclear.
- **Interactive Source Highlighting** — Clicking *Highlight in source* highlights the exact character span inside the read-only Original Client Request panel.
- **Negation & Conflict Detection** — Recognises explicit exclusions (e.g., *"No online ordering"*, *"Do not include a payment gateway"*) and detects contradictions via both Gemini and a deterministic Python rule engine, generating `P1` clarification questions without silently choosing one statement.
- **Prioritised Clarification Questions** — Organised into `P1 – Essential`, `P2 – Important`, and `P3 – Optional`, linked to finding IDs, editable inline, extensible with custom questions (`USER EDITED`), and copyable individually or as a grouped list.
- **Evidence-Based Deliverables Checklist** — Generated solely from validated Confirmed non-exclusion requirements, linked to `REQ-C-xxx` IDs, flagging related open clarifications, with status tracking (`Pending`, `In Progress`, `Completed`) and editable descriptions.
- **Editable 15-Section Project Brief** — Covers Project Title, Overview, Objective, Confirmed Scope, Confirmed Requirements, Unclear Requirements, Missing Information, Functional Requirements, Deliverables, Constraints, Responsibilities, Acceptance Criteria, Clarification Questions, Scope Exclusions, and Pending Decisions.
- **Copy & Export** — Copy full brief, individual sections, single requirements, or grouped questions; download `.md` or `.txt`; or open a clean print-ready PDF layout reflecting all latest edits.
- **Robust Error Handling** — Handles empty/invalid input, oversized requests, missing `GEMINI_API_KEY`, rate limits, network errors, timeouts, invalid JSON, Pydantic schema failures, and backend unavailability while preserving the original input for retry.

---

## 5. Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite 6, Tailwind CSS 4, Lucide React, React session state |
| Backend | Python 3.10+, FastAPI, Pydantic v2, Uvicorn, REST API |
| AI / NLP | Google Gemini API (`google-genai` SDK), prompt engineering, structured JSON output (`response_schema`), deterministic Python evidence/rule validator |
| Testing | pytest, FastAPI `TestClient`, httpx |
| Deployment Prep | Vercel (`frontend/vercel.json`), Render (`backend/render.yaml`), GitHub |

No database, mandatory login, Gmail integration, or WhatsApp integration is used. Editing state is maintained in React for the active browser session.

---

## 6. System Architecture

```text
PASTE CLIENT REQUEST (React Frontend)
        │
        ▼
  POST /analyze  (FastAPI REST API)
        │
        ▼
  Pydantic Input Validation (10–5,000 chars, original text preserved verbatim)
        │
        ▼
  Prompt Builder (prompts.py) + Google Gemini API (analyzer.py, structured JSON)
        │
        ▼
  Pydantic Schema Validation (GeminiAnalysisPayload)
        │
        ▼
  Deterministic Evidence & Rule Engine (validator.py)
   ├── Case & whitespace-tolerant verbatim quote verification
   ├── Rejection of unverified quotes into audit trail
   ├── Vague-term, tentative-wording & negation/exclusion checks
   ├── AI + deterministic contradiction detection & Confirmed demotion
   ├── Domain-aware missing-information validation
   ├── Deduplicated P1 / P2 / P3 clarification question linking
   ├── Evidence-only deliverables checklist builder
   └── 15-section structured project brief assembly
        │
        ▼
  Validated JSON Response (AnalysisResponse)
        │
        ▼
  Split Workspace UI: Editable Tabs + Fixed Original Request Panel + Export
```

---

## 7. Folder Structure

```text
BriefReady/
├── .gitignore
├── README.md
├── docs/
│   ├── TEST_REPORT.md
│   └── ROUND2_SUBMISSION.md
├── backend/
│   ├── main.py              # FastAPI app, routes, CORS, error handling
│   ├── analyzer.py          # Gemini SDK integration & orchestration
│   ├── schemas.py           # Pydantic v2 input/AI/output models
│   ├── prompts.py           # System instructions & prompt builder
│   ├── validator.py         # Quote verification, rules, checklist & brief builder
│   ├── requirements.txt     # Python dependencies
│   ├── .env.example         # Backend environment variable template
│   ├── render.yaml          # Render web service deployment config
│   └── tests/
│       └── test_backend.py  # Automated pytest test suite
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── vercel.json          # Vercel SPA routing config
    ├── .env.example         # Frontend environment variable template
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── components/      # Reusable UI, evidence panel, tabs, print view
        ├── pages/           # LandingPage.jsx & WorkspacePage.jsx
        ├── services/        # Isolated REST API client (api.js)
        ├── hooks/           # Session editing & backend health hooks
        └── utils/           # Constants, span highlighter, MD/TXT/copy exporters
```

---

## 8. Setup & Installation (Windows PowerShell)

> **Tip for Windows PowerShell:** If `npm` fails with a script execution policy error (`npm.ps1 cannot be loaded`), use `npm.cmd` instead — the commands below already use `npm.cmd`.

### Prerequisites
- Python 3.10+ (`python --version`)
- Node.js 18+ (`node --version`)
- A Google Gemini API key from Google AI Studio: https://aistudio.google.com/apikey

### Step 1: Configure & Run the Backend (Terminal 1)

Open PowerShell in the `BriefReady` root folder:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\activate
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Now open `backend/.env` in VS Code and replace `your_gemini_api_key_here` with your real Gemini API key:

```env
GEMINI_API_KEY=AIza...your-real-key...
GEMINI_MODEL=gemini-3-flash-preview
GEMINI_TIMEOUT_SECONDS=45
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

> **Security:** Never commit `backend/.env` to GitHub or include it inside a shared ZIP archive. It is already listed in `.gitignore`. Never place `GEMINI_API_KEY` inside the `frontend/` folder.

Start the FastAPI backend server:

```powershell
uvicorn main:app --reload
```

Verify in your browser:
- Health endpoint: `http://127.0.0.1:8000/health` (check that `"gemini_configured": true`)
- Interactive API docs: `http://127.0.0.1:8000/docs`

### Step 2: Configure & Run the Frontend (Terminal 2)

Open a **second** PowerShell terminal in the `BriefReady` root folder:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

*(If PowerShell blocks `npm.ps1` with a script execution policy error, run `npm.cmd install` and `npm.cmd run dev` instead.)*

Open `http://localhost:5173` (or `http://127.0.0.1:5173`) in your browser. The header badge should show **API Ready** when both servers are running and `GEMINI_API_KEY` is configured.

---

## 9. Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for live analysis) | — | Google Gemini API key |
| `GEMINI_MODEL` | No | `gemini-3-flash-preview` | Gemini model ID |
| `GEMINI_TIMEOUT_SECONDS` | No | `45` | API timeout in seconds (clamped 5–120) |
| `ALLOWED_ORIGINS` | No | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated CORS origins |

### Frontend (`frontend/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `http://127.0.0.1:8000` | Base URL of the FastAPI backend (no trailing slash) |

---

## 10. API Documentation

### `GET /`
Returns API metadata (`name`, `description`, `developer`, `version`, and available endpoints).

### `GET /health`
Lightweight backend liveness endpoint — **independent of Gemini API availability**. Always returns HTTP `200` when FastAPI is running:
```json
{
  "status": "ok"
}
```

### `GET /health/ai`
Reports Gemini AI configuration/readiness separately from backend liveness (never exposes `GEMINI_API_KEY`). Default mode (`?verify=false`) makes **zero** external API calls; pass `?verify=true` on explicit user checks to run a free model metadata lookup (no token generation):
```json
{
  "status": "configured",
  "configured": true,
  "verified": false,
  "model": "gemini-3-flash-preview",
  "error_code": null,
  "message": "Gemini API key is configured (model: gemini-3-flash-preview). Click AI status to verify live access."
}
```

### `POST /analyze`
**Request body:**
```json
{
  "request_text": "Build a modern website for my bakery. Include a menu page and an enquiry form. It should be simple and user-friendly. I need it ASAP."
}
```

**Success response (`200 OK`):** Returns `AnalysisResponse` containing `original_request`, `summary_metrics`, `confirmed_requirements`, `unclear_requirements`, `missing_requirements`, `conflicts`, `exclusions`, `clarification_questions`, `deliverables_checklist`, `project_brief` (15 sections), `validation_notices`, `rejected_findings`, and `disclaimer`.

**Error responses:**
- `422 Unprocessable Entity` — empty, < 10 chars, or > 5,000 chars (`VALIDATION_ERROR`)
- `502 Bad Gateway` — malformed AI JSON, empty AI output, schema mismatch, or upstream model error
- `503 Service Unavailable` — missing/invalid `GEMINI_API_KEY`, rate limit, or network failure
- `504 Gateway Timeout` — Gemini request timed out

---

## 11. Running Automated Tests

```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests\test_backend.py -v
```

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for the actual measured test results and scenario coverage.

---

## 12. Deployment Guide (GitHub, Render & Vercel)

> Deployment links have **not** been created or claimed yet. Follow these steps when publishing.

### Push to GitHub
```powershell
git init
git add .
git status   # Confirm backend/.env and frontend/.env are NOT staged!
git commit -m "Initial BriefReady Round 2 implementation"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### Deploy Backend on Render
1. Sign in to Render and choose **New → Blueprint** or **New → Web Service**.
2. Connect your GitHub repository.
3. Set **Root Directory** to `backend` (or apply `backend/render.yaml`).
4. Build Command: `pip install -r requirements.txt`
5. Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
6. Health Check Path: `/health`
7. Set environment variables in Render Dashboard:
   - `GEMINI_API_KEY` = your Gemini API key
   - `GEMINI_MODEL` = `gemini-3-flash-preview`
   - `GEMINI_TIMEOUT_SECONDS` = `45`
   - `ALLOWED_ORIGINS` = `https://<your-vercel-app>.vercel.app`
8. Copy the live backend URL (no trailing slash) and verify `<backend-url>/health`.

### Deploy Frontend on Vercel
1. Sign in to Vercel and import the same GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Framework Preset: **Vite** (`Build Command`: `npm run build`, `Output Directory`: `dist`).
4. `frontend/vercel.json` is already configured for SPA rewrites.
5. Set environment variable:
   - `VITE_API_BASE_URL` = your live Render backend URL (no trailing slash)
6. Deploy, then add the exact Vercel production URL to `ALLOWED_ORIGINS` on Render and redeploy/refresh the backend.

---

## 13. Limitations

- **No persistent storage:** Edits live in React session state and reset when the page is refreshed (by design for this version).
- **LLM variability:** Gemini outputs can vary slightly across calls; independent Python validation enforces quote grounding and deterministic checks, but subtle semantic misinterpretations remain possible.
- **Human review required:** A valid quotation proves the phrase exists in the client text — it does not guarantee complete or error-free interpretation.
- **Deterministic conflict patterns:** The fallback rule engine covers common feature topics (payments, login, online ordering, mobile app, admin dashboard, booking, database, blog, chat, multilingual, notifications); unusual domain contradictions rely primarily on Gemini's semantic analysis.
- **PDF export uses browser Print-to-PDF:** A print-optimized layout renders crisp vector PDFs without extra binary dependencies.

---

## 14. Future Enhancements (Round 3 Roadmap — Planned, Not Yet Implemented)

1. **Multi-Round Client Clarification Loop** — Generate a shareable link or structured response sheet where clients answer P1/P2/P3 questions and BriefReady automatically re-analyzes and promotes resolved items into Confirmed requirements with revision diffing.
2. **Evidence-Grounded Semantic Verification & Eval Benchmark** — Build a labeled benchmark suite of multi-domain client requests to measure extraction precision, quote fidelity, and conflict recall across prompt and model versions, plus secondary semantic verification against each quote.
3. **Document & Multi-Message Ingestion with Versioned Brief History** — Support uploading client RFPs/notes (`.pdf`, `.docx`, `.txt`) and comparing brief revisions across email threads while preserving full source attribution.
