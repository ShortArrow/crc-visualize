import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync("src/styles.css", "utf8");
const token = (name: string) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))?.[1] ?? "";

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

describe("the faint text colour", () => {
  it.each(["bg", "panel"])(
    "Given the %s background, When the faint text is drawn on it, Then the contrast is at least 4.5:1",
    (background) => {
      expect(contrast(token("muted"), token(background))).toBeGreaterThanOrEqual(4.5);
    },
  );
});
