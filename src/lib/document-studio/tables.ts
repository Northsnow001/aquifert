export type StudioTable = {
  title?: string;
  headers: string[];
  rows: string[][];
};

export type StudioBodyBlock = { type: "text"; text: string } | { type: "table"; table: StudioTable };

function cellsOf(line: string) {
  let next = line.trim();
  if (next.startsWith("|")) next = next.slice(1);
  if (next.endsWith("|")) next = next.slice(0, -1);
  return next.split("|").map((cell) => cell.trim());
}

function isPipeRow(line: string) {
  const cells = cellsOf(line);
  return line.includes("|") && cells.length >= 2;
}

function isSeparator(line: string) {
  return isPipeRow(line) && cellsOf(line).every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s+/g, "")));
}

function tableFromRows(lines: string[]): StudioTable | null {
  if (lines.length < 2) return null;
  const parsed = lines.map(cellsOf);
  const separatorAt = lines.findIndex(isSeparator);
  const headers = separatorAt === 1 ? parsed[0] : parsed[0].every((cell) => !/^\d+$/.test(cell)) ? parsed[0] : parsed[0].map((_, index) => `Column ${index + 1}`);
  const rows = (separatorAt === 1 ? parsed.slice(2) : parsed[0] === headers ? parsed.slice(1) : parsed).filter((row) => row.some(Boolean));
  if (!headers.length || !rows.length) return null;
  const width = Math.max(headers.length, ...rows.map((row) => row.length));
  return {
    headers: Array.from({ length: width }, (_, index) => headers[index] || `Column ${index + 1}`),
    rows: rows.map((row) => Array.from({ length: width }, (_, index) => row[index] || "")),
  };
}

export function splitBodyTables(body: string): StudioBodyBlock[] {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const blocks: StudioBodyBlock[] = [];
  let text: string[] = [];
  const flushText = () => {
    const next = text.join("\n").trim();
    if (next) blocks.push({ type: "text", text: next });
    text = [];
  };
  for (let index = 0; index < lines.length; ) {
    if (!isPipeRow(lines[index] ?? "")) {
      text.push(lines[index] ?? "");
      index += 1;
      continue;
    }
    const start = index;
    while (index < lines.length && isPipeRow(lines[index] ?? "")) index += 1;
    const table = tableFromRows(lines.slice(start, index));
    if (!table) {
      text.push(...lines.slice(start, index));
      continue;
    }
    flushText();
    blocks.push({ type: "table", table });
  }
  flushText();
  return blocks;
}

export function tablesFromBody(body: string) {
  return splitBodyTables(body)
    .filter((block): block is { type: "table"; table: StudioTable } => block.type === "table")
    .map((block) => block.table);
}

export function bodyWithoutTables(body: string) {
  return splitBodyTables(body)
    .filter((block): block is { type: "text"; text: string } => block.type === "text")
    .map((block) => block.text)
    .join("\n\n")
    .trim();
}

export function tablesOf(raw: unknown): StudioTable[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
      const headers = Array.isArray(row.headers) ? row.headers.map((cell) => String(cell ?? "").trim()).filter(Boolean) : [];
      const rows = Array.isArray(row.rows)
        ? row.rows
            .map((entry) => (Array.isArray(entry) ? entry.map((cell) => String(cell ?? "").trim()) : []))
            .filter((entry) => entry.some(Boolean))
        : [];
      if (!headers.length || !rows.length) return null;
      const width = Math.max(headers.length, ...rows.map((entry) => entry.length));
      return {
        title: String(row.title ?? "").trim().slice(0, 120) || undefined,
        headers: Array.from({ length: width }, (_, index) => headers[index] || `Column ${index + 1}`),
        rows: rows.map((entry) => Array.from({ length: width }, (_, index) => (entry[index] || "").slice(0, 400))),
      } satisfies StudioTable;
    })
    .filter((table): table is StudioTable => Boolean(table))
    .slice(0, 8);
}

export function versionTables(version: { body: string; tables?: StudioTable[] }) {
  return version.tables?.length ? version.tables : tablesFromBody(version.body);
}
