import { afterEach, describe, expect, it, vi } from "vitest";
import { initialSettings, persistSettings, settingsToQuery, type Settings } from "./settings";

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

const refuse = () => {
  throw new DOMException("storage is disabled", "SecurityError");
};

/** A browser whose localStorage throws on every access, opened at the URL query search. */
function stubBrowserWithoutStorage(search: string) {
  const replaceState = vi.fn();
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, removeItem: refuse, clear: refuse });
  vi.stubGlobal("location", { search, pathname: "/app/", hash: "#names" });
  vi.stubGlobal("history", { state: null, replaceState });
  return replaceState;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("settings where localStorage is unavailable", () => {
  it("Given localStorage throws on every access, When the app opens with no URL query, Then it starts with the default settings", () => {
    stubBrowserWithoutStorage("");
    expect(initialSettings(defaults)).toEqual(defaults);
  });

  it("Given localStorage throws on every access, When the app opens with width=8 in the URL, Then the URL value is used and the rest are defaults", () => {
    stubBrowserWithoutStorage("?width=8");
    expect(initialSettings(defaults)).toEqual({ ...defaults, form: { ...defaults.form, width: "8" } });
  });

  it("Given localStorage throws on every access, When a setting changes, Then it does not throw and the URL query is still rewritten", () => {
    const replaceState = stubBrowserWithoutStorage("");
    const changed: Settings = { ...defaults, loop: true };
    expect(() => persistSettings(changed)).not.toThrow();
    expect(replaceState).toHaveBeenCalledWith(null, "", `/app/?${settingsToQuery(changed)}#names`);
  });
});
