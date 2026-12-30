import { BRIEF_SECTIONS } from './constants.js';

export function formatSectionValue(value, isList) {
  if (isList) {
    if (Array.isArray(value)) return value.join('\n');
    return String(value ?? '');
  }
  return String(value ?? '');
}

export function parseSectionLines(value) {
  return String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function getEffectiveBriefSections(analysis, briefEdits) {
  const brief = analysis?.project_brief || {};
  return BRIEF_SECTIONS.map((sec) => {
    const isList = sec.type === 'list';
    const rawGenerated = brief[sec.key];
    const generatedText = formatSectionValue(rawGenerated, isList);
    const hasEdit = Object.prototype.hasOwnProperty.call(briefEdits, sec.key);
    const currentText = hasEdit ? briefEdits[sec.key] : generatedText;
    const isUserEdited = hasEdit && briefEdits[sec.key] !== generatedText;
    const baseStatus = brief.section_status?.[sec.key] || 'tbc';
    return {
      ...sec,
      generatedText,
      currentText,
      isUserEdited,
      baseStatus,
      lines: isList ? parseSectionLines(currentText) : [],
    };
  });
}

function getSafeMarkdownFence(text) {
  const matches = String(text ?? '').match(/`+/g) || [];
  const maxLen = matches.reduce((m, s) => Math.max(m, s.length), 2);
  return '`'.repeat(Math.max(3, maxLen + 1));
}

export function getEditedRequirementEntries(analysis, requirementEdits = {}) {
  if (!analysis) return [];
  const all = [
    ...(analysis.confirmed_requirements || []),
    ...(analysis.unclear_requirements || []),
  ];
  return all
    .filter((req) => requirementEdits[req.id]?.isUserEdited)
    .map((req) => ({
      id: req.id,
      status: req.status,
      editedText: requirementEdits[req.id].requirement_text,
      note: requirementEdits[req.id].user_note || '',
      originalQuote: req.source_quote,
    }));
}

export function generateBriefMarkdown({
  analysis,
  briefEdits,
  requirementEdits = {},
  questions,
  checklist,
  includeOriginal = true,
}) {
  const sections = getEffectiveBriefSections(analysis, briefEdits);
  const titleSec = sections.find((s) => s.key === 'project_title');
  const lines = [];

  lines.push(`# ${titleSec?.currentText || 'Project Brief'} — BriefReady`);
  lines.push('');
  lines.push(`- **Analysis ID:** ${analysis.analysis_id}`);
  lines.push(`- **Generated:** ${new Date(analysis.analyzed_at).toLocaleString()}`);
  lines.push(`- **Project Domain:** ${analysis.project_domain}`);
  lines.push(`- **Model:** ${analysis.model_used}`);
  lines.push('');
  lines.push('> Human review remains essential. User-added or modified sections are explicitly marked `USER EDITED` and must not be attributed to the original client.');
  lines.push('');

  for (const sec of sections) {
    const editedTag = sec.isUserEdited ? ' `[USER EDITED]`' : '';
    lines.push(`## ${sec.number}. ${sec.label}${editedTag}`);
    lines.push('');
    if (sec.type === 'list') {
      if (sec.lines.length === 0) {
        lines.push('- To be confirmed');
      } else {
        for (const item of sec.lines) {
          lines.push(`- ${item}`);
        }
      }
    } else {
      lines.push(sec.currentText.trim() || 'To be confirmed');
    }
    lines.push('');
  }

  // Latest edited Deliverables Checklist status table.
  lines.push('## Deliverables Checklist Status');
  lines.push('');
  if (checklist.length === 0) {
    lines.push('No confirmed deliverables available. Resolve unclear or missing requirements first.');
  } else {
    lines.push('| ID | Deliverable | Requirement | Status | Description | Clarification |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    for (const d of checklist) {
      const descTag = d.isUserEdited ? `${d.description} [USER EDITED]` : d.description;
      const clarText = d.needs_clarification ? d.clarification_note || 'Needs clarification' : 'None';
      lines.push(
        `| ${d.id} | ${escapePipe(d.deliverable)} | ${d.related_requirement_id} | ${d.status} | ${escapePipe(descTag)} | ${escapePipe(clarText)} |`
      );
    }
  }
  lines.push('');

  // Latest edited Clarification Questions.
  lines.push('## Clarification Questions (Latest Reviewed List)');
  lines.push('');
  if (questions.length === 0) {
    lines.push('No open clarification questions.');
  } else {
    for (const q of questions) {
      const editedTag = q.isUserEdited ? ' [USER EDITED]' : '';
      const links = q.linked_finding_ids?.length ? ` (Linked: ${q.linked_finding_ids.join(', ')})` : '';
      lines.push(`- **[${q.id} | ${q.priority} – ${q.priority_label}]**${editedTag} ${q.question}${links}`);
      lines.push(`  - *Why it matters:* ${q.why_it_matters}`);
    }
  }
  lines.push('');

  const editedRequirements = getEditedRequirementEntries(analysis, requirementEdits);
  if (editedRequirements.length > 0) {
    lines.push('## Reviewer Edits to Individual Requirements `[USER EDITED]`');
    lines.push('');
    for (const r of editedRequirements) {
      lines.push(`- **[${r.id} | ${r.status.toUpperCase()}] [USER EDITED]** ${r.editedText}`);
      lines.push(`  - *Unaltered evidence quote:* "${r.originalQuote}"`);
      if (r.note) lines.push(`  - *Reviewer note:* ${r.note}`);
    }
    lines.push('');
  }

  if (includeOriginal) {
    const fence = getSafeMarkdownFence(analysis.original_request);
    lines.push('## Appendix: Original Client Request (Unaltered Evidence Reference)');
    lines.push('');
    lines.push(`${fence}text`);
    lines.push(analysis.original_request);
    lines.push(fence);
    lines.push('');
  }

  return lines.join('\n');
}

export function generateBriefText({
  analysis,
  briefEdits,
  requirementEdits = {},
  questions,
  checklist,
  includeOriginal = true,
}) {
  const sections = getEffectiveBriefSections(analysis, briefEdits);
  const titleSec = sections.find((s) => s.key === 'project_title');
  const lines = [];

  lines.push('============================================================');
  lines.push(`BRIEFREADY PROJECT BRIEF: ${titleSec?.currentText || 'Untitled Project'}`);
  lines.push(`Analysis ID: ${analysis.analysis_id}`);
  lines.push(`Generated: ${new Date(analysis.analyzed_at).toLocaleString()}`);
  lines.push(`Project Domain: ${analysis.project_domain}`);
  lines.push('============================================================');
  lines.push('');
  lines.push('NOTE: Human review remains essential. Sections tagged [USER EDITED]');
  lines.push('reflect reviewer edits and are NOT verbatim client statements.');
  lines.push('');

  for (const sec of sections) {
    const editedTag = sec.isUserEdited ? ' [USER EDITED]' : '';
    lines.push(`${sec.number}. ${sec.label.toUpperCase()}${editedTag}`);
    lines.push('-'.repeat(Math.min(60, sec.label.length + editedTag.length + 4)));
    if (sec.type === 'list') {
      if (sec.lines.length === 0) {
        lines.push('  - To be confirmed');
      } else {
        for (const item of sec.lines) {
          lines.push(`  - ${item}`);
        }
      }
    } else {
      lines.push(sec.currentText.trim() || 'To be confirmed');
    }
    lines.push('');
  }

  lines.push('DELIVERABLES CHECKLIST (CURRENT STATUS)');
  lines.push('---------------------------------------');
  if (checklist.length === 0) {
    lines.push('  No confirmed deliverables available.');
  } else {
    for (const d of checklist) {
      const editedTag = d.isUserEdited ? ' [USER EDITED]' : '';
      lines.push(`  - [${d.status}] ${d.id}: ${d.deliverable} (${d.related_requirement_id})${editedTag}`);
      lines.push(`    Description: ${d.description}`);
      if (d.needs_clarification) {
        lines.push(`    Clarification: ${d.clarification_note || 'Needs clarification'}`);
      }
    }
  }
  lines.push('');

  lines.push('CLARIFICATION QUESTIONS (REVIEWED)');
  lines.push('----------------------------------');
  if (questions.length === 0) {
    lines.push('  No open clarification questions.');
  } else {
    for (const q of questions) {
      const editedTag = q.isUserEdited ? ' [USER EDITED]' : '';
      lines.push(`  - [${q.id} | ${q.priority} - ${q.priority_label}]${editedTag} ${q.question}`);
      lines.push(`    Why it matters: ${q.why_it_matters}`);
    }
  }
  lines.push('');

  const editedRequirements = getEditedRequirementEntries(analysis, requirementEdits);
  if (editedRequirements.length > 0) {
    lines.push('REVIEWER EDITS TO INDIVIDUAL REQUIREMENTS [USER EDITED]');
    lines.push('-------------------------------------------------------');
    for (const r of editedRequirements) {
      lines.push(`  - [${r.id} | ${r.status.toUpperCase()}] [USER EDITED] ${r.editedText}`);
      lines.push(`    Unaltered evidence quote: "${r.originalQuote}"`);
      if (r.note) lines.push(`    Reviewer note: ${r.note}`);
    }
    lines.push('');
  }

  if (includeOriginal) {
    lines.push('APPENDIX: ORIGINAL CLIENT REQUEST (UNALTERED)');
    lines.push('---------------------------------------------');
    lines.push(analysis.original_request);
    lines.push('');
  }

  return lines.join('\n');
}

export function formatQuestionsForCopy(questions) {
  if (!questions || questions.length === 0) return 'No open clarification questions.';
  const groups = { P1: [], P2: [], P3: [] };
  for (const q of questions) {
    (groups[q.priority] || groups.P2).push(q);
  }
  const labels = {
    P1: 'P1 – Essential (Required before estimating or starting work)',
    P2: 'P2 – Important (Affects design, content, or implementation)',
    P3: 'P3 – Optional (Can be settled later)',
  };
  const lines = ['BriefReady Clarification Questions', ''];
  for (const prio of ['P1', 'P2', 'P3']) {
    if (groups[prio].length === 0) continue;
    lines.push(labels[prio]);
    for (const q of groups[prio]) {
      const edited = q.isUserEdited ? ' [USER EDITED]' : '';
      lines.push(`- [${q.id}]${edited} ${q.question}`);
      lines.push(`  Why it matters: ${q.why_it_matters}`);
    }
    lines.push('');
  }
  return lines.join('\n').trim();
}

export function formatRequirementForCopy(req) {
  const editedTag = req.isUserEdited ? ' [USER EDITED]' : '';
  const statusLabel = req.status.toUpperCase();
  const lines = [
    `[${req.id}] ${statusLabel} (${req.category})${editedTag}: ${req.requirement_text}`,
    `Evidence quote: "${req.source_quote}"`,
  ];
  if (req.status === 'unclear') {
    if (req.unclear_reason) lines.push(`Why unclear: ${req.unclear_reason}`);
    if (req.what_needs_clarification) lines.push(`Needs clarification: ${req.what_needs_clarification}`);
    if (req.suggested_question) lines.push(`Suggested question: ${req.suggested_question}`);
  } else {
    lines.push(`Explanation: ${req.explanation}`);
  }
  return lines.join('\n');
}

function escapePipe(str) {
  return String(str ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!copied) throw new Error('Clipboard copy failed.');
  return true;
}

export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function sanitizeFilename(name) {
  const base = String(name || 'briefready-project-brief')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'briefready-project-brief';
}
