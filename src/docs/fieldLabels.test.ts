import { describe, expect, it } from "vitest";
import { FIELD_LABELS } from "../ui/paramInfo";

const specs = import.meta.glob("../../docs/spec{,.ja}.md", { query: "?raw", import: "default", eager: true }) as Record<
  string,
  string
>;

const listedLabels = (file: string, sentence: RegExp) =>
  [...(specs[`../../docs/${file}`]?.match(sentence)?.[1] ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1]);

describe("the field labels the specification lists", () => {
  it("Given the English specification, When its list of field labels is read, Then it names what the screen shows", () => {
    expect(listedLabels("spec.md", /; the others are ([^.]+)\./)).toEqual(Object.values(FIELD_LABELS));
  });

  it("Given the Japanese specification, When its list of field labels is read, Then it names what the screen shows", () => {
    expect(listedLabels("spec.ja.md", /、それ以外は (.+?) とする。/)).toEqual(Object.values(FIELD_LABELS));
  });
});
