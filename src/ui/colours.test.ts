import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles.css", "utf8").replace(/\r\n/g, "\n");
const token = (name: string) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))?.[1] ?? "";

/** The value of a declaration in the rule whose selector is exactly the given one. */
const declared = (selector: string, property: string) => {
  const rule = css.split("\n\n").find((block) => block.startsWith(`${selector} {`)) ?? "";
  const value = rule.match(new RegExp(`\\s${property}: ([^;]+);`))?.[1] ?? "";
  const name = value.match(/^var\(--([a-z-]+)\)$/)?.[1];
  return name === undefined ? value : token(name);
};

/** Relative luminance of a #rrggbb colour (WCAG 2.2). */
const luminance = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0);

const contrast = (a: string, b: string) => {
  const [la, lb] = [luminance(a), luminance(b)];
  const [light, dark] = [Math.max(la, lb), Math.min(la, lb)];
  return (light + 0.05) / (dark + 0.05);
};

/** The #rrggbb seen when a colour written as rgb(r g b / a) lies on a #rrggbb background. */
const over = (tint: string, base: string) => {
  const [r, g, b, a] = tint.match(/[0-9.]+/g)!.map(Number);
  const channel = (top: number, i: number) => {
    const under = parseInt(base.slice(1 + 2 * i, 3 + 2 * i), 16);
    return Math.round(top * a! + under * (1 - a!))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${[r!, g!, b!].map(channel).join("")}`;
};

describe("the faint text colour", () => {
  it.each(["bg", "panel"])(
    "Given the %s background, When the faint text is drawn on it, Then the contrast is at least 7:1",
    (background) => {
      expect(contrast(token("muted"), token(background))).toBeGreaterThanOrEqual(7);
    },
  );

  it("Given the running code line, When its note is drawn on the highlight, Then the contrast is at least 7:1", () => {
    const note = declared(".code-line.active .note", "color") || declared(".note", "color");
    expect(contrast(note, declared(".code-line.active", "background"))).toBeGreaterThanOrEqual(7);
  });

  it.each([
    [".compare-log tr.first-diff,\n.byte-log tr.first-diff", ".compare-log tr.first-diff,\n.byte-log tr.first-diff"],
    [".param-table tr.target", ".phone .param-table tr.target td[data-label]::before"],
  ])("Given the highlighted row %s, When its faint text is drawn on it, Then the contrast is at least 7:1", (row, text) => {
    const colour = declared(text, "color") || token("muted");
    expect(contrast(colour, over(declared(row, "background"), token("panel")))).toBeGreaterThanOrEqual(7);
  });
});
