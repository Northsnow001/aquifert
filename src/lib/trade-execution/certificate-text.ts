export type TextPiece = { str: string; x: number; y: number };

const FONT_NOISE = /adobe\s*ucs|identity-?\s*h|cidfont|basefont|fontdescriptor/i;

/** Drops font names and blank lines the old extractor treated as the report. */
export function tidyReport(raw: string) {
  const lines = raw
    .split(/\n/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .filter((line) => !FONT_NOISE.test(line) || line.replace(FONT_NOISE, "").trim().length > 24)
    .filter((line) => /[A-Za-z0-9]/.test(line));
  const unique: string[] = [];
  for (const line of lines) {
    if (unique[unique.length - 1] === line) continue;
    unique.push(line);
  }
  return unique.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** True when the text is a report, not a repeated font name. */
export function reportIsUseful(text: string) {
  const tidy = tidyReport(text);
  if (tidy.length < 24) return false;
  const words = tidy.match(/[A-Za-z]{4,}/g) ?? [];
  return new Set(words.map((word) => word.toLowerCase())).size >= 3;
}

/** Groups PDF text items into reading lines, top to bottom and left to right. */
export function linesFromItems(items: TextPiece[]) {
  const pieces = items
    .map((item) => ({ x: item.x, y: item.y, text: item.str.replace(/\s+/g, " ").trim() }))
    .filter((item) => item.text);
  pieces.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: { y: number; parts: { x: number; text: string }[] }[] = [];
  for (const piece of pieces) {
    const row = rows.find((item) => Math.abs(item.y - piece.y) <= 2.4);
    if (row) row.parts.push(piece);
    else rows.push({ y: piece.y, parts: [piece] });
  }
  return tidyReport(
    rows
      .map((row) => row.parts.sort((a, b) => a.x - b.x).map((part) => part.text).join(" "))
      .join("\n"),
  );
}

/**
 * Fills empty template labels from report lines.
 * A label that already has a value is left as the desk saved it.
 * The long report label receives the whole report when its current value is not a real report.
 */
export function applyReportFields(
  labels: string[],
  report: string,
  current: { label: string; value: string }[],
  reportLabel: string,
) {
  const lines = report.split(/\n/).map((line) => line.trim()).filter(Boolean);
  return labels.map((label) => {
    const existing = current.find((field) => field.label === label)?.value.trim() ?? "";
    if (label === reportLabel) return reportIsUseful(existing) ? existing : report;
    if (existing && reportIsUseful(existing)) return existing;
    if (existing && !FONT_NOISE.test(existing)) return existing;
    const match = lines.find((line) => line.toLowerCase().startsWith(label.toLowerCase()));
    if (!match) return existing && !FONT_NOISE.test(existing) ? existing : "";
    return match.slice(label.length).replace(/^[\s:–—\-./]+/, "").trim() || existing;
  }).map((value, index) => ({ label: labels[index] ?? "", value }));
}
