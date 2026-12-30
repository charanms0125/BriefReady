import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  FlaskConical,
} from 'lucide-react';
import AnalysisOverview from '../components/AnalysisOverview.jsx';
import BriefPanel from '../components/BriefPanel.jsx';
import ChecklistPanel from '../components/ChecklistPanel.jsx';
import EvidencePanel from '../components/EvidencePanel.jsx';
import Logo from '../components/Logo.jsx';
import MissingList from '../components/MissingList.jsx';
import QuestionsPanel from '../components/QuestionsPanel.jsx';
import RequirementsList from '../components/RequirementsList.jsx';
import { BackendStatusPill } from '../components/StatusBadge.jsx';
import { API_BASE_URL } from '../services/api.js';
import {
  ANALYSIS_TABS,
  MAX_REQUEST_LENGTH,
  MIN_REQUEST_LENGTH,
} from '../utils/constants.js';

export default function WorkspacePage({
  session,
  health,
  onRefreshHealth,
  onVerifyAi,
  onBackHome,
  onNotify,
}) {
  const {
    requestInput,
    validationError,
    apiError,
    isLoading,
    analysis,
    activeTab,
    setActiveTab,
    activeHighlight,
    setActiveHighlight,
    briefEdits,
    requirementEdits,
    questions,
    checklist,
    includeOriginalInExport,
    setIncludeOriginalInExport,
    updateInput,
    loadExample,
    runAnalysis,
    resetSession,
    updateBriefSection,
    resetBriefSection,
    updateRequirementText,
    resetRequirementEdit,
    updateQuestion,
    addCustomQuestion,
    deleteCustomQuestion,
    updateChecklistStatus,
    updateChecklistDescription,
    resetChecklistDescription,
  } = session;

  const charCount = requestInput.length;
  const trimmedCount = requestInput.trim().length;
  const isTooLong = charCount > MAX_REQUEST_LENGTH;
  const isTooShort = trimmedCount > 0 && trimmedCount < MIN_REQUEST_LENGTH;

  const tabCounts = analysis
    ? {
        confirmed: analysis.confirmed_requirements.length,
        unclear: analysis.unclear_requirements.length,
        missing: analysis.missing_requirements.length,
        questions: questions.length,
        checklist: checklist.length,
      }
    : {};

  const handleAnalyzeSubmit = async (e) => {
    e?.preventDefault();
    const ok = await runAnalysis();
    onRefreshHealth?.();
    if (ok) {
      onNotify('Analysis complete and verified against the original request.');
    }
  };

  return (
    <div className="no-print min-h-screen bg-slate-50 text-slate-900">
      {/* Sticky Workspace Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              title="Back to landing page"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Home</span>
            </button>
            <button type="button" onClick={onBackHome} className="focus:outline-none">
              <Logo compact />
            </button>
            <span className="hidden text-sm font-bold text-slate-900 sm:inline">
              Brief<span className="text-blue-700">Ready</span> Workspace
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <BackendStatusPill health={health} onRefresh={onRefreshHealth} onVerifyAi={onVerifyAi} />
            {(requestInput || analysis) && (
              <button
                type="button"
                onClick={() => {
                  resetSession();
                  onNotify('Cleared current session.');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New Request
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Independent Connectivity Banners */}
        {health.backendStatus === 'offline' && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-950"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <div>
                <p className="font-semibold">
                  Backend API Offline{' '}
                  {API_BASE_URL ? (
                    <span className="font-mono font-normal opacity-80">({API_BASE_URL})</span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-rose-800">{health.backendError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRefreshHealth}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Connection
            </button>
          </div>
        )}

        {health.backendStatus === 'online' &&
          ['not_configured', 'error', 'unavailable'].includes(health.ai.status) && (
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">
                    Backend API is Online — Gemini AI Status:{' '}
                    {health.ai.status === 'not_configured'
                      ? 'Not Configured'
                      : health.ai.status === 'error'
                      ? 'Error'
                      : 'Unavailable'}
                  </p>
                  <p className="mt-0.5 text-amber-900">{health.ai.message}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onVerifyAi}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Verify Gemini AI
              </button>
            </div>
          )}

        {/* Request Input Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-950">
                Analyse Client Project Request
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Paste a single unstructured client message. Your exact original text is preserved
                unchanged as the fixed evidence reference.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                loadExample();
                onNotify('Loaded sample bakery request. Click Analyse Requirements to run live AI analysis.');
              }}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
            >
              <FlaskConical className="h-3.5 w-3.5 text-blue-700" />
              Example Request
            </button>
          </div>

          <form onSubmit={handleAnalyzeSubmit} className="mt-4 space-y-3">
            <div>
              <label htmlFor="client-request-input" className="sr-only">
                Client project request
              </label>
              <textarea
                id="client-request-input"
                value={requestInput}
                onChange={(e) => updateInput(e.target.value)}
                rows={analysis ? 4 : 6}
                placeholder="Paste the client's project request here... (minimum 10 characters, maximum 5,000 characters)"
                disabled={isLoading}
                className={`w-full resize-y rounded-xl border bg-slate-50/50 p-4 font-mono text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 transition-colors ${
                  validationError || isTooLong
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span
                  className={`font-mono font-medium ${
                    isTooLong
                      ? 'text-rose-700 font-bold'
                      : isTooShort
                      ? 'text-amber-700'
                      : 'text-slate-500'
                  }`}
                >
                  {charCount.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
                </span>
                {isTooLong && (
                  <span className="font-medium text-rose-700">
                    Remove {(charCount - MAX_REQUEST_LENGTH).toLocaleString()} character(s)
                  </span>
                )}
                {isTooShort && (
                  <span className="font-medium text-amber-700">
                    Need {MIN_REQUEST_LENGTH - trimmedCount} more non-whitespace char(s)
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analysing Requirements...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Analyse Requirements
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Validation Error */}
          {validationError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <span>{validationError}</span>
            </div>
          )}

          {/* API / Backend Error */}
          {apiError && (
            <div
              role="alert"
              className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                <div>
                  <p className="font-semibold">
                    Analysis could not be completed{' '}
                    <span className="font-mono text-xs opacity-75">({apiError.errorCode})</span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-rose-800">
                    {apiError.message}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-rose-700">
                    Your original request above has been preserved. No incomplete results were shown.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleAnalyzeSubmit}
                disabled={isLoading}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Analysis
              </button>
            </div>
          )}

          {/* Loading Progress Steps */}
          {isLoading && (
            <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-blue-950">
                <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                Running AI extraction &amp; backend evidence verification...
              </div>
              <div className="mt-2.5 grid gap-2 text-xs text-blue-900/90 sm:grid-cols-4">
                <span>1. Validating input length</span>
                <span>2. Extracting candidates via Gemini</span>
                <span>3. Verifying quotes &amp; conflicts</span>
                <span>4. Building brief &amp; checklist</span>
              </div>
            </div>
          )}
        </section>

        {/* Analysis Dashboard */}
        {analysis && !isLoading && (
          <section className="mt-6">
            {/* Horizontal Tab Navigation */}
            <div
              role="tablist"
              aria-label="Analysis result sections"
              className="thin-scroll flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs"
            >
              {ANALYSIS_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                const count = tabCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {typeof count === 'number' && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Split View: Active Tab Content + Sticky Unaltered Original Request Evidence Panel */}
            <div className="mt-5 grid gap-5 lg:grid-cols-12">
              <div className="order-2 lg:order-1 lg:col-span-8 min-w-0">
                {activeTab === 'overview' && (
                  <AnalysisOverview
                    analysis={analysis}
                    questions={questions}
                    checklist={checklist}
                    onNavigateTab={setActiveTab}
                    onHighlight={setActiveHighlight}
                  />
                )}
                {activeTab === 'confirmed' && (
                  <RequirementsList
                    key="confirmed"
                    items={analysis.confirmed_requirements}
                    mode="confirmed"
                    requirementEdits={requirementEdits}
                    onSaveEdit={updateRequirementText}
                    onResetEdit={resetRequirementEdit}
                    onHighlight={setActiveHighlight}
                    onNotify={onNotify}
                  />
                )}
                {activeTab === 'unclear' && (
                  <RequirementsList
                    key="unclear"
                    items={analysis.unclear_requirements}
                    mode="unclear"
                    requirementEdits={requirementEdits}
                    onSaveEdit={updateRequirementText}
                    onResetEdit={resetRequirementEdit}
                    onHighlight={setActiveHighlight}
                    onNotify={onNotify}
                  />
                )}
                {activeTab === 'missing' && (
                  <MissingList
                    items={analysis.missing_requirements}
                    onNotify={onNotify}
                  />
                )}
                {activeTab === 'questions' && (
                  <QuestionsPanel
                    questions={questions}
                    onUpdateQuestion={updateQuestion}
                    onAddQuestion={addCustomQuestion}
                    onDeleteCustomQuestion={deleteCustomQuestion}
                    onNotify={onNotify}
                  />
                )}
                {activeTab === 'checklist' && (
                  <ChecklistPanel
                    checklist={checklist}
                    onUpdateStatus={updateChecklistStatus}
                    onUpdateDescription={updateChecklistDescription}
                    onResetDescription={resetChecklistDescription}
                    onNotify={onNotify}
                  />
                )}
                {activeTab === 'brief' && (
                  <BriefPanel
                    analysis={analysis}
                    briefEdits={briefEdits}
                    requirementEdits={requirementEdits}
                    questions={questions}
                    checklist={checklist}
                    includeOriginalInExport={includeOriginalInExport}
                    onToggleIncludeOriginal={setIncludeOriginalInExport}
                    onUpdateSection={updateBriefSection}
                    onResetSection={resetBriefSection}
                    onNotify={onNotify}
                  />
                )}
              </div>

              <div className="order-1 lg:order-2 lg:col-span-4 min-w-0">
                <EvidencePanel
                  originalRequest={analysis.original_request}
                  characterCount={analysis.character_count}
                  activeHighlight={activeHighlight}
                  onClearHighlight={() => setActiveHighlight(null)}
                  onNotify={onNotify}
                />
              </div>
            </div>
          </section>
        )}

        {/* Helpful empty-state hint before first analysis */}
        {!analysis && !isLoading && (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-8 text-center">
            <p className="text-sm font-semibold text-slate-800">
              Ready to clarify your first project request
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Paste a client message above or click <strong>Example Request</strong>, then press{' '}
              <strong>Analyse Requirements</strong>.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
