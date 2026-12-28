import { describe, expect, it } from "vitest";
import { problemsBetweenLanguages, problemsWithCitations, readCitations, readTable } from "./behaviourTable";

const docs = import.meta.glob("../../docs/behaviours*.md", { query: "?raw", import: "default", eager: true }) as Record<
  string,
  string
>;
const files = import.meta.glob(["/e2e/**/*.{ts,tsx}", "/src/**/*.{ts,tsx}"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;
const sources = Object.fromEntries(Object.entries(files).map(([path, text]) => [path.slice(1), text]));

const english = readTable(docs["../../docs/behaviours.md"] ?? "");
const japanese = readTable(docs["../../docs/behaviours.ja.md"] ?? "");

const table = (...rows: string[]) =>
  readTable(
    [
      "| Given | When | Then | Pinned | Differs |",
      "| --- | --- | --- | --- | --- |",
      ...rows.map((r) => `| a | b | c | ${r} | d |`),
    ].join("\n"),
  );

describe("the behaviours tables in docs", () => {
  it("Given the English table, When it is read, Then it has rows and most of them cite tests", () => {
    expect(english.length).toBeGreaterThan(50);
    expect(english.filter((r) => r.citations.length > 0).length).toBeGreaterThan(50);
  });

  it("Given the Japanese table, When it is read, Then it has rows and most of them cite tests", () => {
    expect(japanese.length).toBeGreaterThan(50);
    expect(japanese.filter((r) => r.citations.length > 0).length).toBeGreaterThan(50);
  });

  it("Given the English table, When its citations are checked against the files, Then every cited file exists and every cited name is in a string of that file", () => {
    expect(problemsWithCitations(english, sources, "docs/behaviours.md")).toEqual([]);
  });

  it("Given the Japanese table, When its citations are checked against the files, Then every cited file exists and every cited name is in a string of that file", () => {
    expect(problemsWithCitations(japanese, sources, "docs/behaviours.ja.md")).toEqual([]);
  });

  it("Given both tables, When compared, Then they have the same rows and cite the same tests", () => {
    expect(problemsBetweenLanguages(english, japanese)).toEqual([]);
  });
});

describe("readCitations", () => {
  it("Given a path followed by two names and a second path with one, When read, Then each name belongs to the path before it", () => {
    const { citations, faults } = readCitations('`src/a.test.ts` "x", "y"; `e2e/b.spec.ts` "z" (prose)');
    expect(citations).toEqual([
      { path: "src/a.test.ts", names: ["x", "y"] },
      { path: "e2e/b.spec.ts", names: ["z"] },
    ]);
    expect(faults).toEqual([]);
  });

  it("Given a cell that says none, When read, Then there are no citations and no faults", () => {
    expect(readCitations("none")).toEqual({ citations: [], faults: [] });
  });

  it("Given an empty cell, or a cell that cites nothing and does not say none, When read, Then each is a fault", () => {
    expect(readCitations("").faults).toHaveLength(1);
    expect(readCitations("a test somewhere").faults).toEqual(["the cell cites no test and does not say none"]);
    expect(readCitations("なし").faults).toEqual([]);
  });

  it("Given a path outside backticks, When read, Then it is a fault, since it would not be read as a citation", () => {
    expect(readCitations('`src/a.test.ts` "x" e2e/b.spec.ts "y"').faults).toEqual([
      "e2e/b.spec.ts is not in backticks, so it is not read as a citation",
    ]);
  });

  it("Given a component file outside backticks, When read, Then it is a fault too", () => {
    expect(readCitations('`src/a.test.ts` "x" src/ui/App.tsx').faults).toEqual([
      "src/ui/App.tsx is not in backticks, so it is not read as a citation",
    ]);
  });

  it("Given a path with no name, or a name with no path, When read, Then each is a fault", () => {
    expect(readCitations("`src/a.test.ts`").faults).toEqual(["src/a.test.ts is cited without a test name"]);
    expect(readCitations('"x" `src/a.test.ts`').faults).toHaveLength(2);
  });
});

describe("problemsWithCitations", () => {
  const sources = {
    "src/a.test.ts": 'it("Given a thing, When used, Then it works", () => {});',
    "e2e/b.spec.ts": 'test("a page opens", async () => {});',
  };

  it("Given names that the files hold in strings, When checked, Then there are no problems", () => {
    expect(problemsWithCitations(table('`src/a.test.ts` "When used", `e2e/b.spec.ts` "a page opens"'), sources, "t")).toEqual([]);
  });

  it("Given a cited test that was renamed, When checked, Then the row is named with the missing name", () => {
    const problems = problemsWithCitations(
      table('`e2e/b.spec.ts` "a page opens"', '`e2e/b.spec.ts` "a page shows"'),
      sources,
      "t",
    );
    expect(problems).toEqual(['t:4 cites "a page shows", which no string in e2e/b.spec.ts contains']);
  });

  it("Given a cited file that does not exist, When checked, Then the row is named with the missing path", () => {
    expect(problemsWithCitations(table('`e2e/gone.spec.ts` "x"'), sources, "t")).toEqual([
      "t:3 cites e2e/gone.spec.ts, which does not exist",
    ]);
  });

  it("Given a cell that cites a file without a test name, When checked, Then the row is named with that fault", () => {
    expect(problemsWithCitations(table("`src/a.test.ts`"), sources, "t")).toEqual([
      "t:3 src/a.test.ts is cited without a test name",
    ]);
  });

  it("Given a name that appears only in a comment, When checked, Then it is not found", () => {
    const commented = { "src/a.test.ts": '// When used\nit("another", () => {});' };
    expect(problemsWithCitations(table('`src/a.test.ts` "When used"'), commented, "t")).toHaveLength(1);
  });
});

describe("readTable", () => {
  it("Given a row with an escaped pipe, When read, Then the row has a fault, since the columns would shift", () => {
    const rows = readTable(
      ["| a | b | c | d | e |", "| - | - | - | - | - |", '| a \\| b | c | d | `src/a.test.ts` "x" | e |'].join("\n"),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.faults).toContain("the row holds an escaped pipe, which shifts the columns this check reads");
  });
});

describe("problemsBetweenLanguages", () => {
  const rows = ['`src/a.test.ts` "x"', "none", '`e2e/b.spec.ts` "y"'];

  it("Given the same rows in both, When compared, Then there are no problems", () => {
    expect(problemsBetweenLanguages(table(...rows), table(...rows))).toEqual([]);
  });

  it("Given a row missing from one language, When compared, Then the counts and the shifted row are reported", () => {
    const problems = problemsBetweenLanguages(table(...rows), table(rows[0]!, rows[2]!));
    expect(problems[0]).toBe("the English table has 3 rows and the Japanese table has 2");
    expect(problems).toHaveLength(2);
  });

  it("Given a row that cites another name in one language, When compared, Then that row is reported", () => {
    const problems = problemsBetweenLanguages(table(...rows), table(rows[0]!, rows[1]!, '`e2e/b.spec.ts` "z"'));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("row 3");
  });
});
