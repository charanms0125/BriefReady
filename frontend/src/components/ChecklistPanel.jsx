import { AlertTriangle, Check, CheckCircle2, PenLine, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { CHECKLIST_STATUSES } from '../utils/constants.js';
import { StatusBadge } from './StatusBadge.jsx';

export default function ChecklistPanel({
  checklist,
  onUpdateStatus,
  onUpdateDescription,
  onResetDescription,
  onNotify,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftDesc, setDraftDesc] = useState('');

  const completed = checklist.filter((d) => d.status === 'Completed').length;
  const inProgress = checklist.filter((d) => d.status === 'In Progress').length;
  const pending = checklist.filter((d) => d.status === 'Pending').length;
  const pct = checklist.length > 0 ? Math.round((completed / checklist.length) * 100) : 0;

  const statusTone = {
    Pending: 'border-slate-200 bg-slate-50 text-slate-700',
    'In Progress': 'border-blue-200 bg-blue-50 text-blue-800',
    Completed: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900">
          Evidence-Based Deliverables Checklist ({checklist.length})
        </h3>
        <p className="text-xs text-slate-500">
          Built on the backend strictly from validated <strong>Confirmed</strong> requirements
          (exclusions, unclear items, and missing items are never added as confirmed deliverables).
        </p>
      </div>

      {/* Progress Summary */}
      {checklist.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-medium">
              <span className="text-slate-700">Pending: {pending}</span>
              <span className="text-blue-700">In Progress: {inProgress}</span>
              <span className="text-emerald-700">Completed: {completed}</span>
            </div>
            <span className="font-bold text-slate-900">{pct}% completed</span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {checklist.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
          No confirmed deliverables could be generated from this request yet. Clarify the unclear
          and missing items first so deliverables are never invented.
        </div>
      ) : (
        <div className="space-y-3">
          {checklist.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <article
                key={item.id}
                className={`rounded-xl border bg-white p-4 shadow-xs transition-colors ${
                  item.status === 'Completed' ? 'border-emerald-200' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {item.id}
                      </span>
                      <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                        Linked: {item.related_requirement_id}
                      </span>
                      {item.needs_clarification && (
                        <StatusBadge
                          variant="review"
                          labelOverride="NEEDS CLARIFICATION"
                        />
                      )}
                      {item.isUserEdited && <StatusBadge variant="edited" />}
                    </div>

                    <h4
                      className={`mt-2 flex items-center gap-2 text-sm font-bold ${
                        item.status === 'Completed'
                          ? 'text-emerald-900 line-through decoration-emerald-500/60'
                          : 'text-slate-900'
                      }`}
                    >
                      {item.status === 'Completed' && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      )}
                      {item.deliverable}
                    </h4>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Completion status for ${item.deliverable}`}
                      value={item.status}
                      onChange={(e) => {
                        onUpdateStatus(item.id, e.target.value);
                        onNotify(`${item.id} marked as ${e.target.value}.`);
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none ${
                        statusTone[item.status] || statusTone.Pending
                      }`}
                    >
                      {CHECKLIST_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-3 space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                    <label className="block text-[11px] font-semibold text-indigo-800">
                      Edit description (tagged USER EDITED)
                    </label>
                    <textarea
                      value={draftDesc}
                      onChange={(e) => setDraftDesc(e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!draftDesc.trim()) return;
                          onUpdateDescription(item.id, draftDesc.trim());
                          setEditingId(null);
                          onNotify(`Updated description for ${item.id} (USER EDITED).`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                      {item.isUserEdited && (
                        <button
                          type="button"
                          onClick={() => {
                            onResetDescription(item.id);
                            setEditingId(null);
                            onNotify(`Reverted ${item.id} description.`);
                          }}
                          className="ml-auto inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Revert
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 flex items-start justify-between gap-3">
                    <p className="text-xs leading-relaxed text-slate-700">{item.description}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setDraftDesc(item.description);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  </div>
                )}

                {item.needs_clarification && item.clarification_note && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-950">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                    <span>{item.clarification_note}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
