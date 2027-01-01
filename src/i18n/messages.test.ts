import { describe, expect, it } from "vitest";
import { ja } from "./ja";
import { LOCALES } from "./locale";
import { FIELD_LABELS } from "../ui/paramInfo";
import { errorText, MESSAGES, type Messages } from "./messages";

/** Turns the leaves of a dictionary into a list of "path: type". Functions also carry their argument count. */
function shape(value: unknown, path = ""): string[] {
  if (typeof value === "function") return [`${path}: function/${value.length}`];
  if (Array.isArray(value)) return [`${path}: array`];
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([k, v]) => shape(v, path ? `${path}.${k}` : k));
  }
  return [`${path}: ${typeof value}`];
}

/** Every text in a dictionary. Functions are called with placeholder values. */
function texts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value === "function") return [String(value(...Array.from({ length: value.length }, () => 1)))];
  if (Array.isArray(value)) return value.flatMap(texts);
  if (typeof value === "object" && value !== null) return Object.values(value).flatMap(texts);
  return [];
}

const KANA = /[぀-ヿ]/;

describe("MESSAGES", () => {
  it.each(LOCALES)(
    "Given the dictionary for language %s, When comparing its shape with the Japanese dictionary, Then it has the same items and arguments",
    (locale) => {
      expect(shape(MESSAGES[locale])).toEqual(shape(ja));
    },
  );

  it.each(LOCALES)(
    "Given the dictionary for language %s, When looking at every text, Then there is no empty text and no empty alias list",
    (locale) => {
      expect(texts(MESSAGES[locale]).filter((t) => t.trim() === "")).toEqual([]);
      expect(Object.values(MESSAGES[locale].params).every((p) => p.aliases.length > 0)).toBe(true);
    },
  );

  it.each(LOCALES.filter((l) => l !== "ja"))(
    "Given the dictionary for language %s, When looking at every text, Then nothing is left untranslated with kana in it",
    (locale) => {
      expect(texts(MESSAGES[locale]).filter((t) => KANA.test(t))).toEqual([]);
    },
  );
});

describe("errorText", () => {
  it("Given an error in pasted text, When turned into text, Then it ends with the line and column of the error", () => {
    expect(errorText(MESSAGES.en, { code: "badChar", at: { line: 2, column: 7 } })).toBe(
      "Only numbers and separators can be read (line 2, column 7)",
    );
    expect(errorText(MESSAGES.ja, { code: "tooWide", width: 8, at: { line: 1, column: 3 } })).toBe(
      "8 ビットに収まる値にしてください（1 行 3 列）",
    );
  });

  it("Given a poly with its x^width term, When turned into text in each language, Then it says the value that fits and the value without the term", () => {
    const error = { code: "tooWide", width: 16, at: { line: 1, column: 1 }, withoutTerm: "0x1021" } as const;
    for (const locale of Object.keys(MESSAGES) as (keyof typeof MESSAGES)[]) {
      const text = errorText(MESSAGES[locale], error);
      expect(text, locale).toContain("0x1021");
      expect(text, locale).toContain("x^16");
    }
  });
  it("Given a log of the wrong count, When turned into text, Then it gives the count and the counts per byte and per bit", () => {
    expect(errorText(MESSAGES.en, { code: "logCount", got: 2, bytes: 9, bits: 72 })).toBe(
      "2 numbers: expected 9 or 10 (one per byte), or 72 or 73 (one per bit)",
    );
    expect(errorText(MESSAGES.en, { code: "logCount", got: 2, bits: 5 })).toBe("2 numbers: expected 5 or 6 (one per bit)");
  });

  it("Given an error with no position, When turned into text, Then it is the message alone", () => {
    expect(errorText(MESSAGES.en, { code: "notHex" })).toBe("Enter a hexadecimal number");
  });
});

describe("the texts that point to a settings field", () => {
  const { range, crcField, inputMode } = FIELD_LABELS;
  const pointers = (m: Messages): [string, string, string[]][] => [
    ["the description of input", m.fields.input.summary, [inputMode, range]],
    ["the description of range", m.fields.range.summary, [crcField]],
    ["the description of crc in input", m.fields.crcField.summary, [range]],
    ["the error for a frame that does not fit", m.errors.outsideFrame, [range, crcField]],
    ["the row of a frame that does not fit", m.frames.unfit, [range]],
    ["the hint about the range", m.compare.rangeHint(1), [range]],
  ];

  it.each(LOCALES)(
    "Given the dictionary for language %s, When reading them, Then each calls the field by its label",
    (locale) => {
      const missing = pointers(MESSAGES[locale]).flatMap(([where, text, labels]) =>
        labels.filter((label) => !text.includes(label)).map((label) => `${where}: ${label}`),
      );
      expect(missing).toEqual([]);
    },
  );
});
