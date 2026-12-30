import { useEffect, useRef } from 'react';
import { FileLock2, Highlighter, X, Copy } from 'lucide-react';
import { buildHighlightedSegments } from '../utils/highlightText.js';
import { copyToClipboard } from '../utils/exportBrief.js';

const HIGHLIGHT_CLASSES = {
  confirmed: 'bg-emerald-200/80 text-emerald-950 ring-2 ring-emerald-500/50 rounded px-0.5',
  unclear: 'bg-amber-200/90 text-amber-950 ring-2 ring-amber-500/50 rounded px-0.5',
  conflict: 'bg-rose-200/90 text-rose-950 ring-2 ring-rose-500/50 rounded px-0.5',
  exclusion: 'bg-slate-300/80 text-slate-950 ring-2 ring-slate-500/50 rounded px-0.5',
};

export default function EvidencePanel({
  originalRequest,
  characterCount,
  activeHighlight,
  onClearHighlight,
  onNotify,
}) {
  const segments = buildHighlightedSegments(originalRequest, activeHighlight);
  const activeMarkRef = useRef(null);

  useEffect(() => {
    if (activeHighlight && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeHighlight]);

  const handleCopyOriginal = async () => {
    try {
      await copyToClipboard(originalRequest);
      onNotify('Copied unaltered original client request.');
    } catch {
      onNotify('Could not copy to clipboard.', 'error');
    }
  };

  return (
    <aside
      aria-label="Original client request evidence reference"
      className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)]"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FileLock2 className="h-4 w-4 shrink-0 text-slate-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              Original Client Request
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Fixed evidence reference &middot; Unaltered ({characterCount.toLocaleString()} chars)
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyOriginal}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          <Copy className="h-3.5 w-3.5" />
          Copy
        </button>
      </div>

      {activeHighlight && (
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-slate-700">
            <Highlighter className="h-3.5 w-3.5 shrink-0 text-blue-700" />
            <span className="truncate">
              Highlighting <strong>{activeHighlight.label || 'evidence'}</strong>
              {typeof activeHighlight.start === 'number'
                ? ` (chars ${activeHighlight.start}–${activeHighlight.end})`
                : ''}
            </span>
          </span>
          <button
            type="button"
            onClick={onClearHighlight}
            className="inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      )}

      <div className="thin-scroll flex-1 overflow-y-auto px-4 py-4">
        <div className="whitespace-pre-wrap break-words font-mono text-[13px] leading-relaxed text-slate-800">
          {segments.map((seg, idx) =>
            seg.highlighted ? (
              <mark
                key={idx}
                ref={activeMarkRef}
                className={HIGHLIGHT_CLASSES[seg.tone] || HIGHLIGHT_CLASSES.confirmed}
              >
                {seg.text}
              </mark>
            ) : (
              <span key={idx}>{seg.text}</span>
            )
          )}
        </div>
      </div>

      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[11px] leading-snug text-slate-500 rounded-b-2xl">
        This text is locked and never modified by AI processing or user brief edits. Click{' '}
        <span className="font-semibold text-slate-700">Highlight in source</span> on any finding to
        verify its exact wording.
      </div>
    </aside>
  );
}
