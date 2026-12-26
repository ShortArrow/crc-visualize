import { describe, expect, it } from "vitest";
import { branches, fitPath, formatValue, matching, parseValue, splittingParams } from "./narrow";
import { SAMPLE_PRESETS } from "../testing/fixtures";

const names = (presets: readonly { name: string }[]) => presets.map((p) => p.name);

describe("matching", () => {
  it("Given path width=16, poly=0x1021, When candidates are narrowed, Then the 6 with width 16 and poly 0x1021 remain", () => {
    const fixed = [
      { param: "width", value: 16 },
      { param: "poly", value: 0x1021n },
    ] as const;

    expect(matching(SAMPLE_PRESETS, fixed)).toHaveLength(6);
  });

  it("Given an empty path, When candidates are narrowed, Then every preset remains", () => {
    expect(matching(SAMPLE_PRESETS, [])).toEqual(SAMPLE_PRESETS);
  });
});

describe("splittingParams", () => {
  it("Given the sample presets, When the splittable parameters are listed, Then every parameter appears in PARAM_NAMES order", () => {
    expect(splittingParams(SAMPLE_PRESETS)).toEqual(["width", "poly", "init", "refin", "refout", "xorout"]);
  });

  it("Given candidates with width 16 and poly 0x8005, When the splittable parameters are listed, Then width and poly, shared by all candidates, are absent", () => {
    const family = matching(SAMPLE_PRESETS, [
      { param: "width", value: 16 },
      { param: "poly", value: 0x8005n },
    ]);

    expect(splittingParams(family)).not.toContain("width");
    expect(splittingParams(family)).not.toContain("poly");
    expect(splittingParams(family)).toContain("init");
  });

  it("Given a single candidate, When the splittable parameters are listed, Then there are none", () => {
    expect(splittingParams(SAMPLE_PRESETS.slice(0, 1))).toEqual([]);
  });
});

describe("branches", () => {
  it("Given the sample presets, When split by width, Then branches are in ascending order of value and each holds the candidates with that value", () => {
    const result = branches(SAMPLE_PRESETS, "width");

    expect(result.map((b) => [b.value, b.presets.length])).toEqual([
      [3, 1],
      [4, 1],
      [5, 1],
      [7, 1],
      [8, 4],
      [16, 9],
      [32, 4],
    ]);
  });

  it("Given the sample presets, When split by refin, Then the false branch comes first", () => {
    expect(branches(SAMPLE_PRESETS, "refin").map((b) => b.value)).toEqual([false, true]);
  });

  it("Given candidates with width 16 and poly 0x8005, When split by init, Then each branch keeps preset list order", () => {
    const family = matching(SAMPLE_PRESETS, [
      { param: "width", value: 16 },
      { param: "poly", value: 0x8005n },
    ]);

    expect(branches(family, "init").map((b) => [b.value, names(b.presets)])).toEqual([
      [0x0n, ["CRC-16/ARC"]],
      [0xffffn, ["CRC-16/MODBUS", "CRC-16/USB"]],
    ]);
  });
});

describe("fitPath", () => {
  it("Given a fully splittable path and an open branch point, When the path is fitted, Then it stays as is", () => {
    const path = {
      fixed: [
        { param: "width", value: 16 },
        { param: "poly", value: 0x1021n },
      ],
      open: "init",
    } as const;

    expect(fitPath(SAMPLE_PRESETS, path)).toEqual(path);
  });

  it("Given a path containing a value with no candidates, When the path is fitted, Then it is cut just before that value and the branch point closes", () => {
    const path = {
      fixed: [
        { param: "width", value: 16 },
        { param: "poly", value: 0x07n },
        { param: "init", value: 0 },
      ],
      open: "xorout",
    } as const;

    expect(fitPath(SAMPLE_PRESETS, path)).toEqual({ fixed: [{ param: "width", value: 16 }] });
  });

  it("Given a path splitting by a parameter shared by all candidates, When the path is fitted, Then it is cut just before that parameter", () => {
    const path = {
      fixed: [
        { param: "width", value: 16 },
        { param: "poly", value: 0x8005n },
        { param: "width", value: 16 },
      ],
    } as const;

    expect(fitPath(SAMPLE_PRESETS, path)).toEqual({ fixed: path.fixed.slice(0, 2) });
  });

  it("Given a branch point after the candidates are down to one, When the path is fitted, Then the branch point closes", () => {
    const path = { fixed: [{ param: "width", value: 3 }], open: "init" } as const;

    expect(fitPath(SAMPLE_PRESETS, path)).toEqual({ fixed: path.fixed });
  });
});

describe("formatValue", () => {
  it.each([
    ["width", 16, "16"],
    ["poly", 0x1021n, "0x1021"],
    ["xorout", 0xffffffffn, "0xFFFFFFFF"],
    ["refin", true, "true"],
    ["refout", false, "false"],
  ] as const)("Given %s value %s, When formatted, Then %s", (param, value, text) => {
    expect(formatValue(param, value)).toBe(text);
  });
});

describe("parseValue", () => {
  it.each([
    ["width", "16", 16],
    ["poly", "0x1021", 0x1021n],
    ["poly", "0xABCD", 0xabcdn],
    ["poly", "0X1f", 0x1fn],
    ["refin", "true", true],
    ["refout", "false", false],
  ] as const)("Given %s text %s, When parsed, Then %s", (param, text, value) => {
    expect(parseValue(param, text)).toBe(value);
  });

  it.each([
    ["width", "abc"],
    ["width", "0x10"],
    ["poly", "1021"],
    ["refin", "1"],
  ] as const)("Given unparsable %s text %s, When parsed, Then there is no value", (param, text) => {
    expect(parseValue(param, text)).toBeUndefined();
  });
});
