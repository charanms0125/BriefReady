import {
  Check,
  Copy,
  Highlighter,
  PenLine,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { CATEGORY_LABELS, REQUIREMENT_CATEGORIES } from '../utils/constants.js';
import { copyToClipboard, formatRequirementForCopy } from '../utils/exportBrief.js';
import { StatusBadge } from './StatusBadge.jsx';

export default function RequirementsList({
  items,
  mode, // 'confirmed' | 'unclear'
  requirementEdits,
  onSaveEdit,
  onResetEdit,
  onHighlight,
  onNotify,
}) {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [draftNote, setDraftNote] = useState('');

  const presentCategories = REQUIREMENT_CATEGORIES.filter(
    (cat) => cat === 'all' || items.some((i) => i.category === cat)
  );
  const effectiveFilter = presentCategories.includes(categoryFilter) ? categoryFilter : 'all';

  const filtered =
    effectiveFilter === 'all'
      ? items
      : items.filter((item) => item.category === effectiveFilter);

  const startEdit = (item) => {
    const edit = requirementEdits[item.id];
    setEditingId(item.id);
    setDraftText(edit ? edit.requirement_text : item.requirement_text);
    setDraftNote(edit?.user_note || '');
  };

  const commitEdit = (id) => {
    if (!draftText.trim()) return;
    onSaveEdit(id, draftText.trim(), draftNote.trim());
    setEditingId(null);
    onNotify('Requirement updated and tagged USER EDITED.');
  };

  const handleCopy = async (item) => {
    const edit = requirementEdits[item.id];
    const effective = edit
      ? { ...item, requirement_text: edit.requirement_text, isUserEdited: true }
      : item;
    try {
      await copyToClipboard(formatRequirementForCopy(effective));
      onNotify(`Copied ${item.id} to clipboard.`);
    } catch {
      onNotify('Failed to copy requirement.', 'error');
    }
  };

  const isConfirmed = mode === 'confirmed';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            {isConfirmed ? 'Confirmed Requirements' : 'Unclear Requirements'} ({filtered.length})
          </h3>
          <p className="text-xs text-slate-500">
            {isConfirmed
              ? 'Every confirmed requirement includes a backend-verified quotation from the original request.'
              : 'Statements that are vague, subjective, tentative, conflicting, or require clarification before confirmation.'}
          </p>
        </div>

        {presentCategories.length > 2 && (
          <select
            aria-label="Filter by category"
            value={effectiveFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            {presentCategories.map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat] || cat}
              </option>
            ))}
          </select>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
          {isConfirmed
            ? 'No confirmed requirements found for this filter. Review Unclear and Missing tabs to gather details from the client.'
            : 'No unclear requirements identified for this filter.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const edit = requirementEdits[item.id];
            const effectiveText = edit ? edit.requirement_text : item.requirement_text;
            const isEditing = editingId === item.id;
            const highlightTone =
              item.related_conflict_ids?.length > 0
                ? 'conflict'
                : item.category === 'exclusion'
                ? 'exclusion'
                : isConfirmed
                ? 'confirmed'
                : 'unclear';

            return (
              <article
                key={item.id}
                className={`rounded-xl border bg-white p-4 shadow-xs transition-colors ${
                  isConfirmed ? 'border-emerald-200/80' : 'border-amber-200/90'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {item.id}
                    </span>
                    <StatusBadge variant={isConfirmed ? 'confirmed' : 'unclear'} />
                    {item.category === 'exclusion' && <StatusBadge variant="exclusion" />}
                    {item.related_conflict_ids?.length > 0 && <StatusBadge variant="conflict" />}
                    {item.is_tentative && <StatusBadge variant="tentative" />}
                    {item.needs_review && isConfirmed && <StatusBadge variant="review" />}
                    {edit?.isUserEdited && <StatusBadge variant="edited" />}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onHighlight({
                          start: item.start_index,
                          end: item.end_index,
                          tone: highlightTone,
                          label: item.id,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                      title="Highlight original wording in evidence panel"
                    >
                      <Highlighter className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Highlight in source</span>
                    </button>
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        title="Edit wording (marks USER EDITED)"
                      >
                        <PenLine className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      title="Copy requirement"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-3 space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-indigo-800">
                      Edited requirement statement (tagged USER EDITED; quote stays unchanged)
                    </label>
                    <textarea
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="Optional reviewer note..."
                      className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => commitEdit(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                      {edit?.isUserEdited && (
                        <button
                          type="button"
                          onClick={() => {
                            onResetEdit(item.id);
                            setEditingId(null);
                            onNotify(`Reverted ${item.id} to validated AI output.`);
                          }}
                          className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Revert
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="mt-2.5 text-sm font-semibold text-slate-900">
                      {effectiveText}
                    </p>
                    {edit?.user_note && (
                      <p className="mt-1 text-xs text-indigo-800">
                        <span className="font-semibold">Reviewer note [USER EDITED]:</span>{' '}
                        {edit.user_note}
                      </p>
                    )}
                  </>
                )}

                {/* Verbatim Evidence Quote */}
                <div
                  className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                    isConfirmed
                      ? 'border-emerald-100 bg-emerald-50/50'
                      : 'border-amber-100 bg-amber-50/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1 text-emerald-800">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified quote ({item.match_type}
                      {typeof item.start_index === 'number'
                        ? `, chars ${item.start_index}–${item.end_index}`
                        : ''}
                      )
                    </span>
                    {item.original_status_from_ai !== item.status && (
                      <span className="font-semibold text-amber-900">
                        Reclassified from AI &ldquo;{item.original_status_from_ai}&rdquo;
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-slate-800">&ldquo;{item.source_quote}&rdquo;</p>
                </div>

                {/* Details */}
                {isConfirmed ? (
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                    <span className="font-semibold text-slate-700">Explanation:</span>{' '}
                    {item.explanation}
                  </p>
                ) : (
                  <div className="mt-3 space-y-1.5 text-xs">
                    {item.unclear_reason && (
                      <p className="text-slate-700">
                        <span className="font-semibold text-amber-900">Why unclear:</span>{' '}
                        {item.unclear_reason}
                      </p>
                    )}
                    {item.what_needs_clarification && (
                      <p className="text-slate-700">
                        <span className="font-semibold text-slate-900">Needs clarification:</span>{' '}
                        {item.what_needs_clarification}
                      </p>
                    )}
                    {item.suggested_question && (
                      <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-slate-800">
                        <span className="font-semibold text-blue-800">Suggested question:</span>{' '}
                        {item.suggested_question}
                      </p>
                    )}
                  </div>
                )}

                {item.review_reasons?.length > 0 && isConfirmed && (
                  <p className="mt-2 rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-900">
                    <strong>Review indicator:</strong> {item.review_reasons.join(' ')}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
