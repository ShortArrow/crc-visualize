/**
 * The tables in docs/behaviours.md and docs/behaviours.ja.md name, in their Pinned column, the tests that pin each row.
 * A citation is a path in backticks followed by the names, in double quotes, of the tests in that file; a name is a part of a string given to
 * it, test or describe. A cell without a citation says there is none.
 */

export type Citation = Readonly<{ path: string; names: readonly string[] }>;

export type Row = Readonly<{
  line: number;
  first: string;
  pinned: string;
  citations: readonly Citation[];
  faults: readonly string[];
}>;

export type Table = readonly Row[];

const PATH = /`((?:e2e|src)\/[^`]+\.tsx?)`/;
const TOKEN = new RegExp(`${PATH.source}|"([^"]+)"`, "g");
const BARE_PATH = /(?:e2e|src)\/[\w./-]+\.tsx?/g;

/** Reads the citations of one Pinned cell, and what is wrong with the way they are written. */
export function readCitations(cell: string): { citations: Citation[]; faults: string[] } {
  const citations: { path: string; names: string[] }[] = [];
  const faults: string[] = [];
  for (const m of cell.matchAll(TOKEN)) {
    if (m[1] !== undefined) citations.push({ path: m[1], names: [] });
    else if (citations.length === 0) faults.push(`the name "${m[2]}" comes before any path`);
    else citations[citations.length - 1]!.names.push(m[2]!);
  }
  for (const c of citations) if (c.names.length === 0) faults.push(`${c.path} is cited without a test name`);
  const outsideBackticks = cell.replace(/`[^`]*`/g, "");
  for (const bare of outsideBackticks.match(BARE_PATH) ?? [])
    faults.push(`${bare} is not in backticks, so it is not read as a citation`);
  if (citations.length === 0 && !/^(none|なし)/.test(cell.trim())) faults.push("the cell cites no test and does not say none");
  return { citations, faults };
}

function cellsOf(line: string): string[] {
  return line
    .split("|")
    .slice(1, -1)
    .map((c) => c.trim());
}

const isSeparator = (cells: readonly string[]) => cells.length > 0 && cells.every((c) => /^:?-+:?$/.test(c));

/** The body rows of every table in the document, in order. */
export function readTable(markdown: string): Table {
  const lines = markdown.split(/\r?\n/);
  const rows: Row[] = [];
  lines.forEach((text, i) => {
    if (!text.startsWith("|")) return;
    const cells = cellsOf(text);
    const next = i + 1 < lines.length ? cellsOf(lines[i + 1]!) : [];
    const isHeader = isSeparator(next);
    if (isSeparator(cells) || isHeader || cells.length < 5) return;
    const pinned = cells[3] ?? "";
    const { citations, faults } = readCitations(pinned);
    if (text.includes("\\|")) faults.push("the row holds an escaped pipe, which shifts the columns this check reads");
    rows.push({ line: i + 1, first: cells[0] ?? "", pinned, citations, faults });
  });
  return rows;
}

const STRING = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g;

/** Whether the name is a part of a string literal in the source, as a test name is. */
export function hasStringContaining(source: string, name: string): boolean {
  for (const m of source.matchAll(STRING)) if (m[0].includes(name)) return true;
  return false;
}

/** What is wrong with the citations of one table: a missing file, or a name no string in that file contains. */
export function problemsWithCitations(table: Table, sources: Readonly<Record<string, string>>, label: string): string[] {
  const problems: string[] = [];
  for (const row of table) {
    for (const f of row.faults) problems.push(`${label}:${row.line} ${f}`);
    for (const { path, names } of row.citations) {
      const source = sources[path];
      if (source === undefined) {
        problems.push(`${label}:${row.line} cites ${path}, which does not exist`);
        continue;
      }
      for (const name of names)
        if (!hasStringContaining(source, name))
          problems.push(`${label}:${row.line} cites "${name}", which no string in ${path} contains`);
    }
  }
  return problems;
}

const describeCitations = (row: Row) =>
  row.citations.map((c) => `${c.path} ${c.names.map((n) => `"${n}"`).join(" ")}`).join("; ");

/** Where the two languages differ: in the number of rows, or in what a row cites. */
export function problemsBetweenLanguages(english: Table, japanese: Table): string[] {
  const problems: string[] = [];
  if (english.length !== japanese.length)
    problems.push(`the English table has ${english.length} rows and the Japanese table has ${japanese.length}`);
  english.slice(0, japanese.length).forEach((row, i) => {
    const other = japanese[i]!;
    if (describeCitations(row) !== describeCitations(other)) {
      problems.push(
        `row ${i + 1} (${row.first}) cites [${describeCitations(row)}] in English and [${describeCitations(other)}] in Japanese`,
      );
    }
  });
  return problems;
}
