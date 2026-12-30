import { Copy } from 'lucide-react';
import { copyToClipboard } from '../utils/exportBrief.js';
import { PriorityBadge, StatusBadge } from './StatusBadge.jsx';

export default function MissingList({ items, onNotify }) {
  const handleCopy = async (item) => {
    const text = `[${item.id}] MISSING – ${item.topic}: ${item.value}\nDecision area: ${item.decision_area}\nWhy relevant: ${item.reason_relevant}\nWhy it matters: ${item.why_it_matters}\nSuggested question: ${item.suggested_question}`;
    try {
      await copyToClipboard(text);
      onNotify(`Copied ${item.id} to clipboard.`);
    } catch {
      onNotify('Failed to copy item.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900">
          Missing Requirements ({items.length})
        </h3>
        <p className="text-xs text-slate-500">
          Project-relevant information not supplied in the client request. Missing values are
          explicitly marked <strong>To be confirmed</strong> — never invented.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
          No critical missing information gaps were flagged for this request.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-rose-200/90 bg-white p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs font-semibold text-slate-500">{item.id}</span>
                  <StatusBadge variant="missing" />
                  <StatusBadge variant="tbc" />
                  <PriorityBadge priority={item.priority} />
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                    {item.decision_area.replace(/_/g, ' ')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  title="Copy missing item"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>

              <h4 className="mt-2.5 text-sm font-bold text-slate-900">{item.topic}</h4>

              <div className="mt-2 space-y-1.5 text-xs text-slate-700">
                <p>
                  <span className="font-semibold text-slate-900">Why relevant:</span>{' '}
                  {item.reason_relevant}
                </p>
                <p>
                  <span className="font-semibold text-slate-900">Why it matters:</span>{' '}
                  {item.why_it_matters}
                </p>
                <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-slate-800">
                  <span className="font-semibold text-blue-800">Suggested question:</span>{' '}
                  {item.suggested_question}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
