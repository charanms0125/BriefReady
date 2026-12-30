/**
 * Split original text into plain and highlighted segments based on a single active span
 * or a list of non-overlapping spans. Always preserves exact original characters.
 */
export function buildHighlightedSegments(text, activeHighlight) {
  if (!text) return [];
  if (
    !activeHighlight ||
    activeHighlight.start === null ||
    activeHighlight.start === undefined ||
    activeHighlight.end === null ||
    activeHighlight.end === undefined ||
    activeHighlight.start < 0 ||
    activeHighlight.end <= activeHighlight.start ||
    activeHighlight.start >= text.length
  ) {
    return [{ text, highlighted: false, tone: null, label: null }];
  }

  const safeStart = Math.max(0, Math.min(activeHighlight.start, text.length));
  const safeEnd = Math.max(safeStart, Math.min(activeHighlight.end, text.length));

  const segments = [];
  if (safeStart > 0) {
    segments.push({ text: text.slice(0, safeStart), highlighted: false, tone: null, label: null });
  }
  segments.push({
    text: text.slice(safeStart, safeEnd),
    highlighted: true,
    tone: activeHighlight.tone || 'confirmed',
    label: activeHighlight.label || null,
  });
  if (safeEnd < text.length) {
    segments.push({ text: text.slice(safeEnd), highlighted: false, tone: null, label: null });
  }
  return segments;
}

export function buildMultiHighlightSegments(text, ranges = []) {
  if (!text) return [];
  const valid = ranges
    .filter(
      (r) =>
        typeof r.start === 'number' &&
        typeof r.end === 'number' &&
        r.start >= 0 &&
        r.end > r.start &&
        r.start < text.length
    )
    .map((r) => ({ ...r, end: Math.min(r.end, text.length) }))
    .sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

  const segments = [];
  let cursor = 0;

  for (const range of valid) {
    if (range.start < cursor) continue; // skip overlapping secondary ranges cleanly
    if (range.start > cursor) {
      segments.push({ text: text.slice(cursor, range.start), highlighted: false });
    }
    segments.push({
      text: text.slice(range.start, range.end),
      highlighted: true,
      tone: range.tone || 'confirmed',
      label: range.label || null,
    });
    cursor = range.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false });
  }
  return segments;
}
