import {
  Check,
  Copy,
  Download,
  FileText,
  PenLine,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  copyToClipboard,
  downloadTextFile,
  generateBriefMarkdown,
  generateBriefText,
  getEffectiveBriefSections,
  sanitizeFilename,
} from '../utils/exportBrief.js';
import { StatusBadge } from './StatusBadge.jsx';

export default function BriefPanel({
  analysis,
  briefEdits,
  requirementEdits,
  questions,
  checklist,
  includeOriginalInExport,
  onToggleIncludeOriginal,
  onUpdateSection,
  onResetSection,
  onNotify,
}) {
  const [editingKey, setEditingKey] = useState(null);
  const [draftValue, setDraftValue] = useState('');

  const sections = getEffectiveBriefSections(analysis, briefEdits);
  const editedCount = sections.filter((s) => s.isUserEdited).length;
  const titleText =
    sections.find((s) => s.key === 'project_title')?.currentText || 'project-brief';
  const fileBase = sanitizeFilename(titleText);

  const exportPayload = {
    analysis,
    briefEdits,
    requirementEdits,
    questions,
    checklist,
    includeOriginal: includeOriginalInExport,
  };

  const handleCopyFullBrief = async () => {
    try {
      await copyToClipboard(generateBriefMarkdown(exportPayload));
      onNotify('Copied complete project brief (with latest edits).');
    } catch {
      onNotify('Could not copy project brief.', 'error');
    }
  };

  const handleDownloadMd = () => {
    downloadTextFile(
      `${fileBase}-briefready.md`,
      generateBriefMarkdown(exportPayload),
      'text/markdown;charset=utf-8'
    );
    onNotify('Downloaded Markdown project brief (.md).');
  };

  const handleDownloadTxt = () => {
    downloadTextFile(
      `${fileBase}-briefready.txt`,
      generateBriefText(exportPayload),
      'text/plain;charset=utf-8'
    );
    onNotify('Downloaded plain text project brief (.txt).');
  };

  const handlePrintPdf = () => {
    onNotify('Opening print-ready view — choose "Save as PDF".');
    setTimeout(() => window.print(), 150);
  };

  const handleCopySection = async (sec) => {
    const editedTag = sec.isUserEdited ? ' [USER EDITED]' : '';
    const body =
      sec.type === 'list'
        ? sec.lines.map((l) => `- ${l}`).join('\n') || '- To be confirmed'
        : sec.currentText.trim() || 'To be confirmed';
    try {
      await copyToClipboard(`${sec.number}. ${sec.label}${editedTag}\n${body}`);
      onNotify(`Copied "${sec.label}" section.`);
    } catch {
      onNotify('Could not copy section.', 'error');
    }
  };

  const startEdit = (sec) => {
    setEditingKey(sec.key);
    setDraftValue(sec.currentText);
  };

  const saveEdit = (sec) => {
    onUpdateSection(sec.key, draftValue);
    setEditingKey(null);
    onNotify(`Saved "${sec.label}" (marked USER EDITED).`);
  };

  return (
    <div className="space-y-4">
      {/* Header & Export Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Editable Structured Project Brief (15 Sections)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {editedCount > 0
                ? `${editedCount} section(s) marked USER EDITED. Exports always include your latest edits.`
                : 'Review and edit any section below. Unavailable fields remain "To be confirmed".'}
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 select-none">
            <input
              type="checkbox"
              checked={includeOriginalInExport}
              onChange={(e) => onToggleIncludeOriginal(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
            />
            Include original request appendix
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyFullBrief}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Complete Brief
          </button>
          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download .md
          </button>
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5" />
            Download .txt
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            Export PDF (Print)
          </button>
        </div>
      </div>

      {/* 15 Sections */}
      <div className="space-y-3">
        {sections.map((sec) => {
          const isEditing = editingKey === sec.key;
          const isTbcOnly =
            !sec.isUserEdited &&
            (sec.currentText.trim().toLowerCase() === 'to be confirmed' ||
              sec.baseStatus === 'tbc');

          return (
            <section
              key={sec.key}
              className={`rounded-xl border bg-white p-4 shadow-xs ${
                sec.isUserEdited ? 'border-indigo-200' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-bold text-slate-700">
                    {sec.number}
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">{sec.label}</h4>
                  {sec.isUserEdited ? (
                    <StatusBadge variant="edited" />
                  ) : isTbcOnly ? (
                    <StatusBadge variant="tbc" />
                  ) : (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                      Grounded
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEdit(sec)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopySection(sec)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    title={`Copy ${sec.label}`}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {isEditing ? (
                <div className="mt-3 space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                  <p className="text-[11px] font-semibold text-indigo-800">
                    Editing this section marks it USER EDITED (never attributed to the original client).
                    {sec.type === 'list' ? ' Put one item per line.' : ''}
                  </p>
                  {sec.type === 'text' ? (
                    <input
                      type="text"
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  ) : (
                    <textarea
                      value={draftValue}
                      onChange={(e) => setDraftValue(e.target.value)}
                      rows={sec.type === 'list' ? Math.max(4, sec.lines.length + 1) : 3}
                      className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => saveEdit(sec)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-800"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Save Section
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingKey(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                    {sec.isUserEdited && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetSection(sec.key);
                          setEditingKey(null);
                          onNotify(`Reset "${sec.label}" to generated output.`);
                        }}
                        className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset to Generated
                      </button>
                    )}
                  </div>
                </div>
              ) : sec.type === 'list' ? (
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-700">
                  {sec.lines.length === 0 ? (
                    <li className="italic text-slate-500">To be confirmed</li>
                  ) : (
                    sec.lines.map((line, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                        <span className="leading-relaxed">{line}</span>
                      </li>
                    ))
                  )}
                </ul>
              ) : (
                <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                  {sec.currentText.trim() || 'To be confirmed'}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
