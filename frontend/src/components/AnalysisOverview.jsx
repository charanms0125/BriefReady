import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  GitCompareArrows,
  HelpCircle,
  Highlighter,
  ListChecks,
  MessageSquareQuote,
  ShieldAlert,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from './StatusBadge.jsx';

export default function AnalysisOverview({
  analysis,
  questions,
  checklist,
  onNavigateTab,
  onHighlight,
}) {
  const [showAudit, setShowAudit] = useState(false);
  const m = analysis.summary_metrics;
  const p1 = questions.filter((q) => q.priority === 'P1').length;
  const p2 = questions.filter((q) => q.priority === 'P2').length;
  const p3 = questions.filter((q) => q.priority === 'P3').length;
  const completedDeliverables = checklist.filter((d) => d.status === 'Completed').length;

  const cards = [
    {
      label: 'Confirmed',
      value: m.confirmed_count,
      sub: m.exclusion_count > 0 ? `Includes ${m.exclusion_count} exclusion(s)` : 'Verified evidence quotes',
      icon: CheckCircle2,
      tone: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
      iconTone: 'text-emerald-700',
      tab: 'confirmed',
    },
    {
      label: 'Unclear',
      value: m.unclear_count,
      sub: m.reclassified_count > 0 ? `${m.reclassified_count} demoted by validator` : 'Needs client clarification',
      icon: AlertTriangle,
      tone: 'border-amber-200 bg-amber-50/70 text-amber-950',
      iconTone: 'text-amber-700',
      tab: 'unclear',
    },
    {
      label: 'Missing',
      value: m.missing_count,
      sub: 'Marked "To be confirmed"',
      icon: HelpCircle,
      tone: 'border-rose-200 bg-rose-50/70 text-rose-900',
      iconTone: 'text-rose-700',
      tab: 'missing',
    },
    {
      label: 'Clarification Qs',
      value: questions.length,
      sub: `P1: ${p1} · P2: ${p2} · P3: ${p3}`,
      icon: MessageSquareQuote,
      tone: 'border-blue-200 bg-blue-50/60 text-blue-950',
      iconTone: 'text-blue-700',
      tab: 'questions',
    },
    {
      label: 'Deliverables',
      value: checklist.length,
      sub: `${completedDeliverables}/${checklist.length} completed`,
      icon: ListChecks,
      tone: 'border-slate-200 bg-white text-slate-900',
      iconTone: 'text-slate-700',
      tab: 'checklist',
    },
    {
      label: 'Conflicts',
      value: m.conflict_count,
      sub: m.conflict_count > 0 ? 'Must resolve before start' : 'No contradictions flagged',
      icon: GitCompareArrows,
      tone:
        m.conflict_count > 0
          ? 'border-rose-300 bg-rose-50 text-rose-950'
          : 'border-slate-200 bg-white text-slate-900',
      iconTone: m.conflict_count > 0 ? 'text-rose-700' : 'text-slate-500',
      tab: m.conflict_count > 0 ? 'overview' : 'unclear',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Human review notice */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-sm text-blue-950">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
        <div>
          <p className="font-semibold">Evidence-First Clarification — Human Review Required</p>
          <p className="mt-0.5 text-xs leading-relaxed text-blue-900/90">
            {analysis.disclaimer}
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab(card.tab)}
              className={`group rounded-xl border p-4 text-left transition-all hover:shadow-sm ${card.tone}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
                  {card.label}
                </span>
                <Icon className={`h-4 w-4 ${card.iconTone}`} />
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight">{card.value}</div>
              <div className="mt-1 text-xs opacity-75">{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Project Snapshot */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {analysis.project_brief.project_title}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Analysis ID: <span className="font-mono">{analysis.analysis_id}</span> &middot; Domain:{' '}
              <span className="font-medium capitalize text-slate-700">
                {analysis.project_domain.replace(/_/g, ' ')}
              </span>{' '}
              &middot; Model: <span className="font-mono">{analysis.model_used}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('brief')}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Open Editable Brief
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">
          {analysis.project_brief.project_overview}
        </p>
      </div>

      {/* Conflicts */}
      {analysis.conflicts.length > 0 && (
        <section className="rounded-xl border border-rose-200 bg-rose-50/50 p-5">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-5 w-5 text-rose-700" />
            <h3 className="text-sm font-bold text-rose-950">
              Contradictory Statements Flagged ({analysis.conflicts.length})
            </h3>
          </div>
          <p className="mt-1 text-xs text-rose-900/80">
            BriefReady never silently chooses one conflicting statement over another. Resolve these
            with the client before confirming scope.
          </p>
          <div className="mt-4 space-y-3">
            {analysis.conflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="rounded-lg border border-rose-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    {conflict.id}
                  </span>
                  <StatusBadge variant="conflict" />
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    Detected by: {conflict.source === 'both' ? 'AI + Rule Engine' : conflict.source === 'deterministic' ? 'Rule Engine' : 'AI'}
                  </span>
                </div>
                <h4 className="mt-2 text-sm font-semibold text-slate-900">{conflict.summary}</h4>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-rose-100 bg-rose-50/40 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2 text-rose-800 font-semibold">
                      <span>Statement A</span>
                      <button
                        type="button"
                        onClick={() =>
                          onHighlight({
                            start: conflict.statement_a_start,
                            end: conflict.statement_a_end,
                            tone: 'conflict',
                            label: `${conflict.id} (A)`,
                          })
                        }
                        className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                      >
                        <Highlighter className="h-3 w-3" />
                        Highlight
                      </button>
                    </div>
                    <p className="mt-1 font-mono text-slate-800">
                      &ldquo;{conflict.statement_a_quote}&rdquo;
                    </p>
                  </div>
                  <div className="rounded-lg border border-rose-100 bg-rose-50/40 p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2 text-rose-800 font-semibold">
                      <span>Statement B</span>
                      <button
                        type="button"
                        onClick={() =>
                          onHighlight({
                            start: conflict.statement_b_start,
                            end: conflict.statement_b_end,
                            tone: 'conflict',
                            label: `${conflict.id} (B)`,
                          })
                        }
                        className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                      >
                        <Highlighter className="h-3 w-3" />
                        Highlight
                      </button>
                    </div>
                    <p className="mt-1 font-mono text-slate-800">
                      &ldquo;{conflict.statement_b_quote}&rdquo;
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-600">{conflict.explanation}</p>
                <p className="mt-1.5 text-xs font-medium text-rose-900">
                  Ask client: {conflict.clarification_question}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Explicit Scope Exclusions */}
      {analysis.exclusions.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">
              Explicit Scope Exclusions ({analysis.exclusions.length})
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Negated items explicitly excluded by the client. Never added to confirmed deliverables.
          </p>
          <ul className="mt-3 space-y-2">
            {analysis.exclusions.map((excl) => (
              <li
                key={excl.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-500">{excl.id}</span>
                    <StatusBadge variant="exclusion" />
                  </div>
                  <p className="mt-1 font-medium text-slate-900">{excl.requirement_text}</p>
                  <p className="mt-0.5 font-mono text-slate-600">&ldquo;{excl.source_quote}&rdquo;</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onHighlight({
                      start: excl.start_index,
                      end: excl.end_index,
                      tone: 'exclusion',
                      label: excl.id,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                >
                  <Highlighter className="h-3.5 w-3.5" />
                  Highlight
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Backend Validation Audit Log */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowAudit((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left"
        >
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-4 w-4 text-slate-700" />
            <div>
              <span className="text-sm font-semibold text-slate-900">
                Backend Evidence Validation Log
              </span>
              <span className="ml-2 text-xs text-slate-500">
                ({analysis.validation_notices.length} notice(s), {analysis.rejected_findings.length} rejected)
              </span>
            </div>
          </div>
          {showAudit ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>

        {showAudit && (
          <div className="border-t border-slate-100 px-5 py-4 space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">Reclassified to Unclear</div>
                <div className="mt-1 text-lg font-bold text-slate-900">{m.reclassified_count}</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">Rejected (Unverified Quote)</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {m.rejected_unverified_count}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">Items Requiring Review</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {m.human_review_required_count}
                </div>
              </div>
            </div>

            {analysis.rejected_findings.length > 0 && (
              <div>
                <h4 className="font-semibold text-rose-800">
                  Rejected Unverified Findings (Never Shown as Confirmed)
                </h4>
                <ul className="mt-2 space-y-2">
                  {analysis.rejected_findings.map((rej, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-rose-200 bg-rose-50/60 p-3 text-rose-950"
                    >
                      <div className="font-medium">
                        {rej.requirement_text}{' '}
                        <span className="text-rose-700">(AI proposed: {rej.proposed_status})</span>
                      </div>
                      <div className="mt-1 font-mono text-rose-800">
                        Unverified quote: &ldquo;{rej.unverified_quote}&rdquo;
                      </div>
                      <div className="mt-0.5 text-rose-700">{rej.reason}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {analysis.validation_notices.length > 0 ? (
              <div>
                <h4 className="font-semibold text-slate-800">Enforcement Notices</h4>
                <ul className="mt-2 space-y-1.5">
                  {analysis.validation_notices.map((n, idx) => (
                    <li
                      key={idx}
                      className={`rounded-lg border px-3 py-2 ${
                        n.severity === 'warning'
                          ? 'border-amber-200 bg-amber-50/60 text-amber-950'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="font-mono text-[11px] font-semibold opacity-75">
                        [{n.code}]
                      </span>{' '}
                      {n.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-slate-500">
                All AI findings matched verbatim quotations with no demotions or rejections needed.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
