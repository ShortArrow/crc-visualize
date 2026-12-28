import { CRC_FIELDS } from "./domain/frames";
import {
  BASE_FIELDS,
  isIndexText,
  isInputReadable,
  parseValueBelow,
  parseWidth,
  type BaseField,
  type ConfigForm,
} from "./domain/parse";
import { ELEMENT_IDS, type Base } from "./domain/paste";
import type { InputMode } from "./domain/presets";
import { isLocale, type Locale } from "./i18n/locale";
import { breakpointsFromParam, breakpointsToParam, type Breakpoint } from "./playback/breakpoints";
import type { SpeedMode } from "./playback/playback";
import { CODE_LANGS, type CodeLang } from "./ui/codeLangs";
import { RATES } from "./ui/Controls";

/** Settings restored on the next visit; the playback position is not included. */
export type Settings = Readonly<{
  form: ConfigForm;
  speedMode: SpeedMode;
  rate: number;
  loop: boolean;
  codeLang: CodeLang;
  locale: Locale;
  breakpoints: readonly Breakpoint[];
}>;

/** localStorage key; bump the version when the stored format changes. */
export const SETTINGS_KEY = "crc-visualize:settings:v1";

const INPUT_MODES: readonly InputMode[] = ["bits", "hex", "text"];
const SPEED_MODES: readonly SpeedMode[] = ["auto", "steady"];
const CODE_LANG_IDS = Object.keys(CODE_LANGS) as CodeLang[];

type Fields = Readonly<Record<string, unknown>>;
const isRecord = (v: unknown): v is Fields => typeof v === "object" && v !== null && !Array.isArray(v);
const pick = <T>(v: unknown, valid: (x: unknown) => x is T, fallback: T): T => (valid(v) ? v : fallback);
const isString = (x: unknown): x is string => typeof x === "string";
const isBoolean = (x: unknown): x is boolean => typeof x === "boolean";
const oneOf =
  <T>(options: readonly T[]) =>
  (x: unknown): x is T =>
    options.includes(x as T);

const isBase = oneOf<Base>([16, 10]);

function restoreBases(v: unknown, d: ConfigForm["bases"]): ConfigForm["bases"] {
  const b = isRecord(v) ? v : {};
  return Object.fromEntries(BASE_FIELDS.map((k) => [k, pick(b[k], isBase, d[k])])) as ConfigForm["bases"];
}

/** The base-10 fields as the URL lists them, separated by commas; empty when every field is at base 16. */
const basesToParam = (bases: ConfigForm["bases"]): string => BASE_FIELDS.filter((k) => bases[k] === 10).join(",");

/** Reads the base parameter; undefined when it names something other than a base field. */
function basesFromParam(param: string): ConfigForm["bases"] | undefined {
  const decimal = param === "" ? [] : param.split(",");
  if (!decimal.every(oneOf<string>(BASE_FIELDS))) return undefined;
  return Object.fromEntries(BASE_FIELDS.map((k) => [k, decimal.includes(k) ? 10 : 16])) as Record<BaseField, Base>;
}

function restoreForm(v: unknown, d: ConfigForm): ConfigForm {
  const f = isRecord(v) ? v : {};
  return {
    width: pick(f.width, isString, d.width),
    poly: pick(f.poly, isString, d.poly),
    init: pick(f.init, isString, d.init),
    refin: pick(f.refin, isBoolean, d.refin),
    refout: pick(f.refout, isBoolean, d.refout),
    xorout: pick(f.xorout, isString, d.xorout),
    inputMode: pick(f.inputMode, oneOf(INPUT_MODES), d.inputMode),
    input: pick(f.input, isString, d.input),
    from: pick(f.from, isString, d.from),
    to: pick(f.to, isString, d.to),
    crcField: pick(f.crcField, oneOf(CRC_FIELDS), d.crcField),
    frame: pick(f.frame, isString, d.frame),
    bases: restoreBases(f.bases, d.bases),
    element: pick(f.element, oneOf(ELEMENT_IDS), d.element),
  };
}

/** The widest CRC width the app reads; see parseWidth. */
const MAX_WIDTH = 64;

/**
 * form with every text item that cannot be read replaced by its default, as spec chapter 6 says of the kept settings. poly, init and
 * xorout are read in the bases the form holds, against the stored width; when that width itself cannot be read they are read against
 * the widest width, so that a damaged width does not take values that were good with it.
 */
function readableItems(form: ConfigForm, d: ConfigForm): ConfigForm {
  const width = parseWidth(form.width).ok ? form.width : d.width;
  const limit = parseWidth(form.width);
  const fits = (text: string, field: BaseField, allowZero: boolean) =>
    parseValueBelow(text, form.bases[field], limit.ok ? limit.value : MAX_WIDTH, allowZero).ok;
  return {
    ...form,
    width,
    poly: fits(form.poly, "poly", false) ? form.poly : d.poly,
    init: fits(form.init, "init", true) ? form.init : d.init,
    xorout: fits(form.xorout, "xorout", true) ? form.xorout : d.xorout,
    input: isInputReadable(form) ? form.input : d.input,
    from: isIndexText(form.from) ? form.from : d.from,
    to: isIndexText(form.to) ? form.to : d.to,
    frame: isIndexText(form.frame) ? form.frame : d.frame,
  };
}

/** Breakpoints of unknown shape, kept only where they read back the same through the bp parameter. */
const restoreBreakpoints = (v: unknown, d: readonly Breakpoint[]): readonly Breakpoint[] =>
  Array.isArray(v) && v.every(isRecord) ? breakpointsFromParam(breakpointsToParam(v as Breakpoint[])) : d;

/** Restores settings from the stored string raw; unreadable items and items with the wrong shape or range, or text that cannot be read, take the defaults value. */
export function restoreSettings(raw: string | null, defaults: Settings): Settings {
  let parsed: unknown;
  try {
    parsed = raw === null ? undefined : JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  const settings = validate(parsed, defaults);
  return { ...settings, form: readableItems(settings.form, defaults.form) };
}

/** Validates a value v of unknown shape as settings; invalid items take the defaults value. */
function validate(v: unknown, defaults: Settings): Settings {
  const s = isRecord(v) ? v : {};
  return {
    form: restoreForm(s.form, defaults.form),
    speedMode: pick(s.speedMode, oneOf(SPEED_MODES), defaults.speedMode),
    rate: pick(s.rate, oneOf<number>(RATES), defaults.rate),
    loop: pick(s.loop, isBoolean, defaults.loop),
    codeLang: pick(s.codeLang, oneOf(CODE_LANG_IDS), defaults.codeLang),
    locale: pick(s.locale, isLocale, defaults.locale),
    breakpoints: restoreBreakpoints(s.breakpoints, defaults.breakpoints),
  };
}

const TEXT_FIELDS = ["width", "poly", "init", "xorout", "inputMode", "input", "from", "to", "crcField", "frame"] as const;
const FLAG_FIELDS = ["refin", "refout"] as const;
const flag = (b: boolean) => (b ? "1" : "0");
const unflag = (v: string): unknown => (v === "1" ? true : v === "0" ? false : v);

/**
 * Turns settings into a URL query string (without the leading ?); booleans are 1/0, the speed mode is speed, the code language is
 * code, the display language is lang, the breakpoints are bp. base and element are written even at their defaults.
 */
export function settingsToQuery({ form, speedMode, rate, loop, codeLang, locale, breakpoints }: Settings): string {
  const q = new URLSearchParams();
  for (const k of TEXT_FIELDS) q.set(k, form[k]);
  for (const k of FLAG_FIELDS) q.set(k, flag(form[k]));
  q.set("base", basesToParam(form.bases));
  q.set("element", form.element);
  q.set("speed", speedMode);
  q.set("rate", String(rate));
  q.set("loop", flag(loop));
  q.set("code", codeLang);
  q.set("lang", locale);
  q.set("bp", breakpointsToParam(breakpoints));
  return q.toString();
}

/** Reads settings from the URL query search; items missing from the query and invalid items take the base value. */
export function settingsFromQuery(search: string, base: Settings): Settings {
  const q = new URLSearchParams(search);
  const has = (k: string) => q.has(k);
  const get = (k: string) => q.get(k)!;
  const form: Record<string, unknown> = { ...base.form };
  for (const k of TEXT_FIELDS) if (has(k)) form[k] = get(k);
  for (const k of FLAG_FIELDS) if (has(k)) form[k] = unflag(get(k));
  if (has("base")) form.bases = basesFromParam(get("base"));
  if (has("element")) form.element = get("element");
  return validate(
    {
      form,
      speedMode: has("speed") ? get("speed") : base.speedMode,
      rate: has("rate") ? Number(get("rate")) : base.rate,
      loop: has("loop") ? unflag(get("loop")) : base.loop,
      codeLang: has("code") ? get("code") : base.codeLang,
      locale: has("lang") ? get("lang") : base.locale,
      breakpoints: has("bp") ? breakpointsFromParam(get("bp")) : base.breakpoints,
    },
    base,
  );
}

/** Reads settings from localStorage; returns defaults where storage is unavailable. */
export function loadSettings(defaults: Settings): Settings {
  try {
    return restoreSettings(localStorage.getItem(SETTINGS_KEY), defaults);
  } catch {
    return defaults;
  }
}

/** Writes settings to localStorage; does nothing where storage is unavailable, so as not to block the user. */
export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    return;
  }
}

/** Settings at startup; items in the URL query take precedence over the localStorage values (or defaults if none). */
export function initialSettings(defaults: Settings): Settings {
  return settingsFromQuery(location.search, loadSettings(defaults));
}

/**
 * Saves settings to localStorage (unless toStorage is false) and rewrites the URL query without adding a history entry. The app passes
 * false when it opens, so that stored text it could not read stays in storage until the user changes something.
 */
export function persistSettings(settings: Settings, toStorage = true): void {
  if (toStorage) saveSettings(settings);
  history.replaceState(history.state, "", `${location.pathname}?${settingsToQuery(settings)}${location.hash}`);
}
