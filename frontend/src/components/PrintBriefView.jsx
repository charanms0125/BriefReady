import { getEditedRequirementEntries, getEffectiveBriefSections } from '../utils/exportBrief.js';

/**
 * Print-only executive brief layout for crisp vector PDF export via browser Save as PDF.
 */
export default function PrintBriefView({
  analysis,
  briefEdits,
  requirementEdits,
  questions,
  checklist,
  includeOriginalInExport,
}) {
  if (!analysis) return null;
  const sections = getEffectiveBriefSections(analysis, briefEdits);
  const editedRequirements = getEditedRequirementEntries(analysis, requirementEdits);
  const title = sections.find((s) => s.key === 'project_title')?.currentText || 'Project Brief';

  return (
    <div className="print-only text-slate-900">
      <div className="border-b-2 border-slate-900 pb-4 mb-5">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-blue-800">
              BriefReady · Evidence-Based Project Brief
            </div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">{title}</h1>
          </div>
          <div className="text-right text-[9pt] text-slate-600">
            <div>ID: {analysis.analysis_id}</div>
            <div>{new Date(analysis.analyzed_at).toLocaleString()}</div>
            <div>Domain: {analysis.project_domain}</div>
          </div>
        </div>
        <p className="mt-3 rounded border border-slate-300 bg-slate-50 px-3 py-2 text-[9pt] text-slate-700">
          <strong>Review Notice:</strong> Human review remains essential. Sections tagged{' '}
          <strong>[USER EDITED]</strong> reflect reviewer modifications and are not attributed to
          the original client request.
        </p>
      </div>

      <div className="space-y-4">
        {sections.map((sec) => (
          <section key={sec.key} className="print-break-avoid border-b border-slate-200 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              {sec.number}. {sec.label}
              {sec.isUserEdited && (
                <span className="ml-2 rounded border border-indigo-300 bg-indigo-50 px-1.5 py-0.5 text-[8pt] font-semibold text-indigo-800">
                  USER EDITED
                </span>
              )}
            </h2>
            {sec.type === 'list' ? (
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[9.5pt] text-slate-800">
                {sec.lines.length === 0 ? (
                  <li>To be confirmed</li>
                ) : (
                  sec.lines.map((line, i) => <li key={i}>{line}</li>)
                )}
              </ul>
            ) : (
              <p className="mt-1 whitespace-pre-wrap text-[9.5pt] text-slate-800">
                {sec.currentText.trim() || 'To be confirmed'}
              </p>
            )}
          </section>
        ))}

        {/* Deliverables Status Table */}
        <section className="print-break-avoid pt-2">
          <h2 className="text-sm font-bold text-slate-900 mb-2">
            Deliverables Checklist (Latest Status)
          </h2>
          {checklist.length === 0 ? (
            <p className="text-[9.5pt] text-slate-700">
              No confirmed deliverables generated yet.
            </p>
          ) : (
            <table className="w-full border-collapse border border-slate-300 text-[8.5pt]">
              <thead>
                <tr className="bg-slate-100 text-left">
                  <th className="border border-slate-300 p-1.5">ID</th>
                  <th className="border border-slate-300 p-1.5">Deliverable</th>
                  <th className="border border-slate-300 p-1.5">Req ID</th>
                  <th className="border border-slate-300 p-1.5">Status</th>
                  <th className="border border-slate-300 p-1.5">Description</th>
                </tr>
              </thead>
              <tbody>
                {checklist.map((d) => (
                  <tr key={d.id}>
                    <td className="border border-slate-300 p-1.5 font-mono">{d.id}</td>
                    <td className="border border-slate-300 p-1.5 font-semibold">{d.deliverable}</td>
                    <td className="border border-slate-300 p-1.5 font-mono">{d.related_requirement_id}</td>
                    <td className="border border-slate-300 p-1.5">{d.status}</td>
                    <td className="border border-slate-300 p-1.5">
                      {d.description}
                      {d.isUserEdited ? ' [USER EDITED]' : ''}
                      {d.needs_clarification ? ` — ${d.clarification_note}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Clarification Questions */}
        <section className="print-break-avoid pt-2">
          <h2 className="text-sm font-bold text-slate-900 mb-1.5">
            Clarification Questions (Reviewed List)
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-[9.5pt] text-slate-800">
            {questions.map((q) => (
              <li key={q.id}>
                <strong>
                  [{q.id} | {q.priority} – {q.priority_label}]
                </strong>{' '}
                {q.isUserEdited ? '[USER EDITED] ' : ''}
                {q.question} <span className="text-slate-600">({q.why_it_matters})</span>
              </li>
            ))}
          </ul>
        </section>

        {editedRequirements.length > 0 && (
          <section className="print-break-avoid border-t border-slate-200 pt-3">
            <h2 className="text-sm font-bold text-slate-900 mb-1.5">
              Reviewer Edits to Individual Requirements{' '}
              <span className="ml-1 rounded border border-indigo-300 bg-indigo-50 px-1.5 py-0.5 text-[8pt] font-semibold text-indigo-800">
                USER EDITED
              </span>
            </h2>
            <ul className="list-disc space-y-1 pl-5 text-[9pt] text-slate-800">
              {editedRequirements.map((r) => (
                <li key={r.id}>
                  <strong>[{r.id} | {r.status.toUpperCase()}]</strong> {r.editedText}{' '}
                  <span className="text-slate-600">(Original quote: &ldquo;{r.originalQuote}&rdquo;)</span>
                  {r.note ? <span className="text-indigo-800"> — Note: {r.note}</span> : null}
                </li>
              ))}
            </ul>
          </section>
        )}

        {includeOriginalInExport && (
          <section className="print-break-avoid border-t border-slate-300 pt-3">
            <h2 className="text-sm font-bold text-slate-900 mb-1.5">
              Appendix: Original Client Request (Unaltered Evidence Reference)
            </h2>
            <pre className="whitespace-pre-wrap rounded border border-slate-300 bg-slate-50 p-3 font-mono text-[8.5pt] text-slate-800">
              {analysis.original_request}
            </pre>
          </section>
        )}
      </div>

      <footer className="mt-8 border-t border-slate-200 pt-2 text-[8pt] text-slate-500">
        Generated by BriefReady — Developed by Charan M S (Founder &amp; Sole Project Developer).
      </footer>
    </div>
  );
}
