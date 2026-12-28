import { afterEach, describe, expect, it, vi } from "vitest";
import { persistSettings, restoreSettings, settingsFromQuery, settingsToQuery, type Settings } from "./settings";

const defaults: Settings = {
  form: {
    width: "3",
    poly: "0x3",
    init: "0x0",
    refin: false,
    refout: false,
    xorout: "0x0",
    inputMode: "bits",
    input: "10101",
    from: "",
    to: "",
    crcField: "none",
    frame: "0",
    bases: { input: 16, poly: 16, init: 16, xorout: 16 },
    element: "8",
  },
  speedMode: "auto",
  rate: 1,
  loop: false,
  codeLang: "pseudo",
  locale: "ja",
  breakpoints: [],
};

const saved: Settings = {
  form: {
    width: "16",
    poly: "1021",
    init: "0x0",
    refin: true,
    refout: true,
    xorout: "0x0",
    inputMode: "text",
    input: "123456789",
    from: "1",
    to: "",
    crcField: "le",
    frame: "2",
    bases: { input: 10, poly: 10, init: 16, xorout: 16 },
    element: "16le",
  },
  speedMode: "steady",
  rate: 4,
  loop: true,
  codeLang: "haskell",
  locale: "de",
  breakpoints: [
    { kind: "line", runs: "xor", hit: 5, enabled: true },
    { kind: "byte", byte: 3, enabled: false },
  ],
};

describe("restoreSettings", () => {
  it("Given no stored value, When restored, Then the defaults are used", () => {
    expect(restoreSettings(null, defaults)).toEqual(defaults);
  });

  it("Given saved settings, When restored, Then they come back unchanged", () => {
    expect(restoreSettings(JSON.stringify(saved), defaults)).toEqual(saved);
  });

  it.each(["{broken", "42"])(
    "Given stored value %j that is not valid JSON or not shaped like settings, When restored, Then the defaults are used",
    (raw) => {
      expect(restoreSettings(raw, defaults)).toEqual(defaults);
    },
  );

  it("Given a stored value with items of the wrong shape or range, When restored, Then only those items fall back to the defaults", () => {
    const raw = JSON.stringify({
      form: {
        ...saved.form,
        refin: "yes",
        inputMode: "octal",
        input: undefined,
        crcField: "mid",
        frame: 2,
        bases: { poly: 8 },
        element: "64",
      },
      speedMode: "fast",
      rate: 3,
      loop: true,
      codeLang: "cobol",
      locale: "ru",
      breakpoints: "xor",
    });

    expect(restoreSettings(raw, defaults)).toEqual({
      form: {
        ...saved.form,
        refin: defaults.form.refin,
        inputMode: defaults.form.inputMode,
        input: defaults.form.input,
        crcField: defaults.form.crcField,
        frame: defaults.form.frame,
        bases: defaults.form.bases,
        element: defaults.form.element,
      },
      speedMode: defaults.speedMode,
      rate: defaults.rate,
      loop: true,
      codeLang: defaults.codeLang,
      locale: defaults.locale,
      breakpoints: defaults.breakpoints,
    });
  });
});

type FormItem = keyof Settings["form"];

/** Stored form items whose text is well-typed but cannot be read: spec chapter 6 resets such an item to its own default. */
const HEX_POLY = { ...saved.form.bases, poly: 16 } as const;

const UNREADABLE: readonly (readonly [string, FormItem, Partial<Settings["form"]>])[] = [
  ["width 0", "width", { width: "0" }],
  ["width above 64", "width", { width: "65" }],
  ["width that is not a number", "width", { width: "abc" }],
  ["width that is empty", "width", { width: "" }],
  ["width that is not whole", "width", { width: "3.5" }],
  ["width that is negative", "width", { width: "-1" }],
  ["poly that is zero", "poly", { poly: "0x0", bases: HEX_POLY }],
  ["poly that is malformed hex", "poly", { poly: "0xZZ", bases: HEX_POLY }],
  ["poly that is empty", "poly", { poly: "", bases: HEX_POLY }],
  ["poly that does not fit the width", "poly", { poly: "0x10000", bases: HEX_POLY }],
  ["init that is malformed hex", "init", { init: "0xZZ" }],
  ["init that is empty", "init", { init: "" }],
  ["init that does not fit the width", "init", { init: "0x10000" }],
  ["xorout that is malformed hex", "xorout", { xorout: "0xZZ" }],
  ["xorout that is empty", "xorout", { xorout: "" }],
  ["xorout that does not fit the width", "xorout", { xorout: "0x10000" }],
  ["bits input with a character other than 0 and 1", "input", { inputMode: "bits", input: "1012" }],
  ["bits input longer than 256 bits", "input", { inputMode: "bits", input: "1".repeat(257) }],
  ["text input longer than 256 bits", "input", { inputMode: "text", input: "a".repeat(33) }],
  ["hex input that is malformed", "input", { inputMode: "hex", input: "xyz" }],
  ["hex input of more than 64 frames", "input", { inputMode: "hex", input: "00\n".repeat(65) }],
  ["hex input with a frame of more than 256 bytes", "input", { inputMode: "hex", input: "00 ".repeat(257) }],
  ["from that is not a number", "from", { from: "abc" }],
  ["from that is negative", "from", { from: "-1" }],
  ["from that is not whole", "from", { from: "1.5" }],
  ["to that is not a number", "to", { to: "abc" }],
  ["to that is negative", "to", { to: "-1" }],
  ["frame that is not a number", "frame", { frame: "abc" }],
  ["frame that is negative", "frame", { frame: "-1" }],
];

describe("restoreSettings of text items", () => {
  const restoreForm = (patch: Partial<Settings["form"]>) =>
    restoreSettings(JSON.stringify({ ...saved, form: { ...saved.form, ...patch } }), defaults).form;

  it.each(UNREADABLE)(
    "Given a stored %s, When restored, Then only that item falls back to its default",
    (_label, item, patch) => {
      const form = restoreForm(patch);

      expect(form).toEqual({ ...saved.form, ...patch, [item]: defaults.form[item] });
    },
  );

  it("Given a stored width that cannot be read, When restored, Then poly, init and xorout that read on their own are kept", () => {
    const form = restoreForm({ width: "abc", poly: "0x8005", init: "0xFFFF", xorout: "0x1", bases: HEX_POLY });

    expect([form.width, form.poly, form.init, form.xorout]).toEqual([defaults.form.width, "0x8005", "0xFFFF", "0x1"]);
  });

  it("Given a stored init and xorout of zero and defaults that are not zero, When restored, Then zero is kept as it reads", () => {
    const other = { ...defaults, form: { ...defaults.form, init: "0x5", xorout: "0x5" } };
    const form = restoreSettings(JSON.stringify({ ...saved, form: { ...saved.form, init: "0x0", xorout: "0x0" } }), other).form;

    expect([form.init, form.xorout]).toEqual(["0x0", "0x0"]);
  });

  it("Given a stored width that cannot be read and poly and init in base 10, When restored, Then each is read in its own base", () => {
    const form = restoreForm({
      width: "abc",
      poly: "32773",
      init: "65535",
      xorout: "FF",
      bases: { ...saved.form.bases, poly: 10, init: 10, xorout: 16 },
    });

    expect([form.poly, form.init, form.xorout]).toEqual(["32773", "65535", "FF"]);
  });

  it("Given a stored width that cannot be read, When poly cannot be read in any width, Then only that item is reset", () => {
    const form = restoreForm({ width: "abc", poly: "0xZZ", init: "0x7", bases: HEX_POLY });

    expect([form.width, form.poly, form.init]).toEqual([defaults.form.width, defaults.form.poly, "0x7"]);
  });

  it("Given init stored in base 10 and poly and xorout in base 16, When restored, Then each is read in its own base", () => {
    const patch = {
      width: "8",
      poly: "1D",
      init: "255",
      xorout: "FF",
      bases: { ...saved.form.bases, poly: 16, init: 10, xorout: 16 },
    } as const;

    expect(restoreForm(patch)).toEqual({ ...saved.form, ...patch });
  });

  it.each<[string, Partial<Settings["form"]>]>([
    ["the largest width", { width: "64" }],
    ["values that fill the width", { init: "0xFFFF", xorout: "0xFFFF" }],
    ["empty bits input", { inputMode: "bits", input: "" }],
    ["bits input with blanks", { inputMode: "bits", input: "1010 0101" }],
    ["bits input of exactly 256 bits", { inputMode: "bits", input: "1".repeat(256) }],
    ["hex input of exactly 64 frames", { inputMode: "hex", input: "00\n".repeat(64) }],
    ["empty range ends", { from: "", to: "" }],
    ["a range of byte numbers", { from: "0", to: "3" }],
    ["a frame number", { frame: "0" }],
  ])("Given stored %s that can be read, When restored, Then they are kept", (_label, patch) => {
    expect(restoreForm(patch)).toEqual({ ...saved.form, ...patch });
  });
});

describe("settingsToQuery / settingsFromQuery", () => {
  it("Given settings, When written to a query and read back, Then the original settings result", () => {
    expect(settingsFromQuery(settingsToQuery(saved), defaults)).toEqual(saved);
  });

  it("Given settings, When written to a query, Then booleans are 1/0, the speed mode is speed, the code language is code and the display language is lang", () => {
    const query = new URLSearchParams(settingsToQuery(saved));

    expect(query.get("refin")).toBe("1");
    expect(query.get("loop")).toBe("1");
    expect(query.get("speed")).toBe("steady");
    expect(query.get("inputMode")).toBe("text");
    expect(query.get("code")).toBe("haskell");
    expect(query.get("lang")).toBe("de");
    expect(query.get("bp")).toBe("xor@5,!byte3");
    expect([query.get("from"), query.get("to"), query.get("crcField"), query.get("frame")]).toEqual(["1", "", "le", "2"]);
    expect([query.get("base"), query.get("element")]).toEqual(["input,poly", "16le"]);
  });

  it("Given every base at 16 and the element at 8, When written to a query, Then base is empty and element is 8", () => {
    const query = new URLSearchParams(settingsToQuery(defaults));

    expect([query.get("base"), query.get("element")]).toEqual(["", "8"]);
  });

  it("Given a query with a width and a poly that cannot be read, When read, Then the text is kept so the field can show its error", () => {
    const form = settingsFromQuery("?width=99&poly=0xZZ", saved).form;

    expect([form.width, form.poly]).toEqual(["99", "0xZZ"]);
  });

  it("Given saved bases and element, When a query with an empty base and element 8 is read, Then the query's bases and element win", () => {
    expect(settingsFromQuery("?base=&element=8", saved).form).toMatchObject({
      bases: { input: 16, poly: 16, init: 16, xorout: 16 },
      element: "8",
    });
  });

  it("Given an input value containing symbols and Japanese text, When written to a query and read back, Then the original input value results", () => {
    const tricky: Settings = { ...saved, form: { ...saved.form, input: "a&b=c ?#日本語" } };

    expect(settingsFromQuery(settingsToQuery(tricky), defaults)).toEqual(tricky);
  });

  it("Given base settings, When a query with only some items is read, Then items missing from the query keep the base value", () => {
    expect(settingsFromQuery("?poly=0x7", saved)).toEqual({ ...saved, form: { ...saved.form, poly: "0x7" } });
    expect(settingsFromQuery("", saved)).toEqual(saved);
  });

  it("Given base settings, When a query with an invalid value is read, Then that item keeps the base value", () => {
    expect(
      settingsFromQuery(
        "?refin=maybe&inputMode=octal&rate=3&speed=fast&loop=2&lang=ko&code=cobol&crcField=mid&base=poly,width&element=64",
        saved,
      ),
    ).toEqual(saved);
  });
});

describe("persistSettings", () => {
  afterEach(() => vi.unstubAllGlobals());

  const spies = () => {
    const setItem = vi.fn();
    const replaceState = vi.fn();
    vi.stubGlobal("localStorage", { setItem });
    vi.stubGlobal("history", { state: null, replaceState });
    vi.stubGlobal("location", { pathname: "/", hash: "" });
    return { setItem, replaceState };
  };

  it("Given settings, When persisted, Then both the stored value and the URL are written", () => {
    const { setItem, replaceState } = spies();

    persistSettings(saved);

    expect(setItem).toHaveBeenCalledOnce();
    expect(replaceState).toHaveBeenCalledOnce();
  });

  it("Given settings, When persisted without storing, Then only the URL is written and the stored value stays", () => {
    const { setItem, replaceState } = spies();

    persistSettings(saved, false);

    expect(setItem).not.toHaveBeenCalled();
    expect(replaceState).toHaveBeenCalledOnce();
  });
});
