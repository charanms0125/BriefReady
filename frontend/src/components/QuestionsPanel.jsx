import { Check, Copy, PenLine, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { copyToClipboard, formatQuestionsForCopy } from '../utils/exportBrief.js';
import { PriorityBadge, StatusBadge } from './StatusBadge.jsx';

export default function QuestionsPanel({
  questions,
  onUpdateQuestion,
  onAddQuestion,
  onDeleteCustomQuestion,
  onNotify,
}) {
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [draftQ, setDraftQ] = useState('');
  const [draftWhy, setDraftWhy] = useState('');
  const [draftPrio, setDraftPrio] = useState('P2');

  const [showAddForm, setShowAddForm] = useState(false);
  const [newPriority, setNewPriority] = useState('P2');
  const [newQuestion, setNewQuestion] = useState('');
  const [newWhy, setNewWhy] = useState('');
  const [newTopic, setNewTopic] = useState('');

  const filtered =
    priorityFilter === 'all'
      ? questions
      : questions.filter((q) => q.priority === priorityFilter);

  const counts = {
    all: questions.length,
    P1: questions.filter((q) => q.priority === 'P1').length,
    P2: questions.filter((q) => q.priority === 'P2').length,
    P3: questions.filter((q) => q.priority === 'P3').length,
  };

  const startEdit = (q) => {
    setEditingId(q.id);
    setDraftQ(q.question);
    setDraftWhy(q.why_it_matters);
    setDraftPrio(q.priority);
  };

  const saveEdit = (id) => {
    if (!draftQ.trim()) return;
    const labelMap = { P1: 'Essential', P2: 'Important', P3: 'Optional' };
    onUpdateQuestion(id, {
      question: draftQ.trim(),
      why_it_matters: draftWhy.trim() || 'Clarifies scope before implementation.',
      priority: draftPrio,
      priority_label: labelMap[draftPrio] || 'Important',
    });
    setEditingId(null);
    onNotify('Clarification question updated (USER EDITED).');
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    onAddQuestion({
      priority: newPriority,
      question: newQuestion,
      whyItMatters: newWhy,
      linkedTopic: newTopic,
    });
    setNewQuestion('');
    setNewWhy('');
    setNewTopic('');
    setShowAddForm(false);
    onNotify('Added custom clarification question (USER EDITED).');
  };

  const handleCopyAll = async () => {
    try {
      await copyToClipboard(formatQuestionsForCopy(filtered));
      onNotify(`Copied ${filtered.length} clarification question(s).`);
    } catch {
      onNotify('Failed to copy questions.', 'error');
    }
  };

  const handleCopyOne = async (q) => {
    const edited = q.isUserEdited ? ' [USER EDITED]' : '';
    const text = `[${q.id} | ${q.priority} – ${q.priority_label}]${edited} ${q.question}\nWhy it matters: ${q.why_it_matters}`;
    try {
      await copyToClipboard(text);
      onNotify(`Copied ${q.id}.`);
    } catch {
      onNotify('Failed to copy question.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Clarification Questions ({filtered.length})
          </h3>
          <p className="text-xs text-slate-500">
            Prioritised into <strong>P1 Essential</strong>, <strong>P2 Important</strong>, and{' '}
            <strong>P3 Optional</strong>. Edits and custom additions are tagged USER EDITED.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Question
          </button>
          <button
            type="button"
            onClick={handleCopyAll}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Questions
          </button>
        </div>
      </div>

      {/* Priority filter pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All (${counts.all})` },
          { id: 'P1', label: `P1 – Essential (${counts.P1})` },
          { id: 'P2', label: `P2 – Important (${counts.P2})` },
          { id: 'P3', label: `P3 – Optional (${counts.P3})` },
        ].map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setPriorityFilter(pill.id)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              priorityFilter === pill.id
                ? 'border-blue-700 bg-blue-700 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Add custom question form */}
      {showAddForm && (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-900">
              Add Custom Question (Tagged USER EDITED)
            </span>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-indigo-700 hover:text-indigo-900"
              aria-label="Close add question form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value)}
              className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs text-slate-800"
            >
              <option value="P1">P1 – Essential</option>
              <option value="P2">P2 – Important</option>
              <option value="P3">P3 – Optional</option>
            </select>
            <input
              type="text"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder="Related topic (optional)"
              className="sm:col-span-2 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs text-slate-800"
            />
          </div>
          <textarea
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            rows={2}
            required
            placeholder="Write the clarification question for the client..."
            className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900"
          />
          <input
            type="text"
            value={newWhy}
            onChange={(e) => setNewWhy(e.target.value)}
            placeholder="Why this information matters (optional)"
            className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs text-slate-800"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Save Question
          </button>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
          No clarification questions in this priority level.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((q) => {
            const isEditing = editingId === q.id;
            return (
              <article
                key={q.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-slate-500">{q.id}</span>
                    <PriorityBadge priority={q.priority} />
                    {q.linked_finding_type === 'conflict' && <StatusBadge variant="conflict" />}
                    {q.isUserEdited && <StatusBadge variant="edited" />}
                    {q.linked_finding_ids?.map((fid) => (
                      <span
                        key={fid}
                        className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600"
                      >
                        {fid}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(q)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      >
                        <PenLine className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyOne(q)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      aria-label={`Copy ${q.id}`}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {q.isUserAdded && (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCustomQuestion(q.id);
                          onNotify(`Removed custom question ${q.id}.`);
                        }}
                        className="inline-flex items-center rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-50"
                        aria-label={`Delete ${q.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-3 space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                    <div className="flex items-center gap-2">
                      <select
                        value={draftPrio}
                        onChange={(e) => setDraftPrio(e.target.value)}
                        className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs text-slate-800"
                      >
                        <option value="P1">P1 – Essential</option>
                        <option value="P2">P2 – Important</option>
                        <option value="P3">P3 – Optional</option>
                      </select>
                      <span className="text-[11px] font-semibold text-indigo-800">
                        Changes are tagged USER EDITED
                      </span>
                    </div>
                    <textarea
                      value={draftQ}
                      onChange={(e) => setDraftQ(e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                    <input
                      type="text"
                      value={draftWhy}
                      onChange={(e) => setDraftWhy(e.target.value)}
                      className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveEdit(q.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-800"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 space-y-1.5">
                    <p className="text-sm font-semibold text-slate-900">{q.question}</p>
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Why it matters:</span>{' '}
                      {q.why_it_matters}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Topic: <span className="font-medium text-slate-700">{q.linked_topic}</span>
                      {q.source_quote && (
                        <>
                          {' '}
                          &middot; Quote: <span className="font-mono">&ldquo;{q.source_quote}&rdquo;</span>
                        </>
                      )}
                    </p>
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
