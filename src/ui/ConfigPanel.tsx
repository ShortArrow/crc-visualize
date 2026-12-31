import { type ReactNode, type FocusEvent, type MouseEvent } from "react";
import type { BaseField, ConfigError, ConfigField, ConfigForm } from "../domain/parse";
import { PRESETS, type InputMode, type Preset } from "../domain/presets";
import { Badge, elementText, nextElement } from "./Badge";
import { polynomialText } from "./format";
import { presetLabel } from "./presetLabel";
import type { CrcParams, ParamName } from "../domain/trace";
import { focusHandlers, type ParamFocus } from "./paramFocus";
import type { FieldTipHandlers } from "./useFieldTip";
import { useMessages } from "../i18n/I18n";
import { errorText } from "../i18n/messages";
import { FIELD_LABELS, type FieldName } from "./paramInfo";

/** Turns a preset into form values. */
export function formFromPreset({ params, input }: Preset): ConfigForm {
  return formFromParams(params, input);
}

/** The form values for params and input. */
export function formFromParams(params: CrcParams, input: Preset["input"]): ConfigForm {
  const hex = (n: bigint) => `0x${n.toString(16).toUpperCase()}`;
  return {
    width: String(params.width),
    poly: hex(params.poly),
    init: hex(params.init),
    refin: params.refin,
    refout: params.refout,
    xorout: hex(params.xorout),
    inputMode: input.mode,
    input: input.text,
    from: "",
    to: "",
    crcField: "none",
    frame: "0",
    bases: { input: 16, poly: 16, init: 16, xorout: 16 },
    element: "8",
  };
}

type Props = Readonly<{
  form: ConfigForm;
  /** The parsed parameters, or undefined while the settings are invalid. */
  params: CrcParams | undefined;
  presetName: string | undefined;
  errors: Partial<Record<ConfigField, ConfigError>>;
  onChange: (form: ConfigForm) => void;
  focus: ParamFocus;
  /** Reports the non-parameter field under the mouse or focus (undefined when it leaves). */
  onFieldHover: (field: FieldName | undefined) => void;
  tip: FieldTipHandlers;
}>;

const CUSTOM = "";

/** Settings panel for the CRC parameters and input. */
export function ConfigPanel({ form, params, presetName, errors, onChange, focus, onFieldHover, tip }: Props) {
  const m = useMessages();
  const set = <K extends keyof ConfigForm>(key: K, value: ConfigForm[K]) => onChange({ ...form, [key]: value });
  const paramField = (param: ParamName, control: ReactNode, className = "") => {
    const error = errors[param as ConfigField];
    const classes = [className, error && "invalid", focus.focused === param && "hl"].filter(Boolean).join(" ");
    const highlight = focusHandlers(focus, param);
    const tipField = tip.field(param);
    return (
      <label
        className={classes}
        data-param={param}
        {...highlight}
        onFocus={(e) => {
          highlight.onFocus();
          tipField.onFocus(e);
        }}
        onBlur={(e) => {
          highlight.onBlur();
          tipField.onBlur(e);
        }}
        onMouseEnter={(e) => {
          highlight.onMouseEnter();
          tipField.onMouseEnter(e);
        }}
        onMouseLeave={() => {
          highlight.onMouseLeave();
          tipField.onMouseLeave();
        }}
      >
        <span className="param-name" {...tip.name(param)}>
          {param}
        </span>
        {control}
        {error ? <small className="error">{errorText(m, error)}</small> : null}
      </label>
    );
  };
  const hover = (field: FieldName) => ({
    onMouseEnter: (e: MouseEvent<HTMLElement>) => {
      onFieldHover(field);
      tip.field(field).onMouseEnter(e);
    },
    onMouseLeave: () => {
      onFieldHover(undefined);
      tip.field(field).onMouseLeave();
    },
    onFocus: (e: FocusEvent<HTMLElement>) => {
      onFieldHover(field);
      tip.field(field).onFocus(e);
    },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      onFieldHover(undefined);
      tip.field(field).onBlur(e);
    },
  });
  const baseBadge = (key: BaseField) => (
    <Badge
      kind="base"
      name={m.badges.base}
      text={String(form.bases[key])}
      onPress={() => set("bases", { ...form.bases, [key]: form.bases[key] === 16 ? 10 : 16 })}
    />
  );
  const text = (key: "width" | "poly" | "init" | "xorout") =>
    paramField(
      key,
      <>
        {key === "width" ? (
          <input value={form[key]} spellCheck={false} onChange={(e) => set(key, e.target.value)} />
        ) : (
          <span className="field-row">
            <input value={form[key]} spellCheck={false} onChange={(e) => set(key, e.target.value)} />
            {baseBadge(key)}
          </span>
        )}
        {key === "poly" && params ? (
          <small className="generator">g(x) = {polynomialText(params.width, params.poly)}</small>
        ) : null}
      </>,
    );
  const check = (key: "refin" | "refout") =>
    paramField(key, <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} />, "check-field");

  return (
    <form className="config" onSubmit={(e) => e.preventDefault()}>
      <label data-field="preset" {...hover("preset")}>
        <span {...tip.name("preset")}>{FIELD_LABELS.preset}</span>
        <select
          value={presetName ?? CUSTOM}
          onChange={(e) => {
            const preset = PRESETS.find((p) => p.name === e.target.value);
            if (preset) onChange(formFromPreset(preset));
          }}
        >
          <option value={CUSTOM} disabled>
            custom
          </option>
          {PRESETS.map((p) => (
            <option key={p.name} value={p.name}>
              {presetLabel(p)}
            </option>
          ))}
        </select>
      </label>
      {text("width")}
      {text("poly")}
      {text("init")}
      {check("refin")}
      {check("refout")}
      {text("xorout")}
      <label data-field="inputMode" {...hover("inputMode")}>
        <span {...tip.name("inputMode")}>{FIELD_LABELS.inputMode}</span>
        <select value={form.inputMode} onChange={(e) => set("inputMode", e.target.value as InputMode)}>
          <option value="bits">bits</option>
          <option value="hex">hex</option>
          <option value="text">text (UTF-8)</option>
        </select>
      </label>
      <label className={`input-field ${errors.input ? "invalid" : ""}`} data-field="input" {...hover("input")}>
        <span {...tip.name("input")}>{FIELD_LABELS.input}</span>
        {form.inputMode === "hex" ? (
          <span className="field-row">
            <textarea
              wrap="off"
              rows={Math.min(Math.max(form.input.split("\n").length, 2), 8)}
              value={form.input}
              spellCheck={false}
              onChange={(e) => set("input", e.target.value)}
            />
            <span className="badges">
              {baseBadge("input")}
              <Badge
                kind="element"
                name={m.badges.element}
                text={elementText(form.element)}
                onPress={() => set("element", nextElement(form.element))}
              />
            </span>
          </span>
        ) : (
          <input value={form.input} spellCheck={false} onChange={(e) => set("input", e.target.value)} />
        )}
        {errors.input ? <small className="error">{errorText(m, errors.input)}</small> : null}
      </label>
    </form>
  );
}
