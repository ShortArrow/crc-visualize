import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { PARAM_NAMES, type CrcParams, type ParamName } from "../domain/trace";
import { useMessages } from "../i18n/I18n";
import { FIELD_LABELS, paramNotes, type FieldName } from "./paramInfo";
import { tipPlace } from "./tipSide";
import type { TipTarget } from "./useFieldTip";

type Props = Readonly<{
  target: TipTarget | undefined;
  params: CrcParams | undefined;
  onEnter: () => void;
  onLeave: () => void;
  onClose: () => void;
}>;

const TIP_ID = "field-tip";
const FIELD = ".config [data-param], .config [data-field]";

const isParam = (topic: string): topic is ParamName => (PARAM_NAMES as readonly string[]).includes(topic);

/**
 * The tooltip of a settings field (spec chapter 7): full name and description, and for a parameter its aliases and the notes that
 * depend on the settings, omitted while params is absent. Drawn over the page, so it moves nothing.
 */
export function FieldTip({ target, params, onEnter, onLeave, onClose }: Props) {
  const tip = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!target) return;
    const place = (event?: Event) => {
      const el = tip.current;
      // Its own scrolling moves nothing, and placing it again would lose the scroll position.
      if (!el || event?.target === el) return;
      const field = target.field.getBoundingClientRect();
      if (field.width === 0) return onClose();
      // As wide as the settings the field is one of, so a half-width field does not make a tall, narrow tooltip.
      const panel = (target.field.closest(".config") ?? target.field).getBoundingClientRect();
      // The rects are in zoomed pixels; the style is written in the page's own.
      const zoom = Number(document.documentElement.style.zoom) || 1;
      el.style.left = `${panel.left / zoom}px`;
      el.style.width = `${panel.width / zoom}px`;
      const scrolled = el.scrollTop;
      el.style.removeProperty("--tip-room");
      const { side, room } = tipPlace(field.top / zoom, (window.innerHeight - field.bottom) / zoom, el.offsetHeight);
      el.style.setProperty("--tip-room", `${room}px`);
      el.dataset.side = side;
      el.style.top = `${side === "above" ? field.top / zoom - el.offsetHeight : field.bottom / zoom}px`;
      el.scrollTop = scrolled;
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  });

  useLayoutEffect(() => {
    const control = document.activeElement;
    if (!target || !control || !target.field.contains(control)) return;
    control.setAttribute("aria-describedby", TIP_ID);
    return () => control.removeAttribute("aria-describedby");
  });

  useEffect(() => {
    // The focus stays in the field, so the field's keys are what can scroll a text that does not fit.
    const onKey = (e: KeyboardEvent) => {
      const el = tip.current;
      const down = e.key === "PageDown";
      if ((!down && e.key !== "PageUp") || e.altKey || e.ctrlKey || e.metaKey) return;
      if (!el || el.scrollHeight <= el.clientHeight || !document.activeElement?.closest(FIELD)) return;
      e.preventDefault();
      el.scrollBy({ top: down ? el.clientHeight : -el.clientHeight, behavior: "instant" });
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, []);

  if (!target) return null;
  return createPortal(
    <div
      key={target.topic}
      id={TIP_ID}
      ref={tip}
      role="tooltip"
      className="param-help"
      data-param={target.topic}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      // A press that does not scroll closes it, which is how a touch screen gets it out of the way.
      onClick={onClose}
      // Keeps the focus in the field, whose blur would close the tooltip, while the tooltip is pressed or scrolled.
      onMouseDown={(e) => e.preventDefault()}
    >
      {isParam(target.topic) ? <ParamPage param={target.topic} params={params} /> : <FieldPage field={target.topic} />}
    </div>,
    document.body,
  );
}

function ParamPage({ param, params }: Readonly<{ param: ParamName; params: CrcParams | undefined }>) {
  const m = useMessages();
  const info = m.params[param];
  const notes = params ? paramNotes(param, params, m) : [];
  return (
    <>
      <div className="param-help-head">
        <span className="param-help-title">{info.title}</span>
        <code className="param-name">{param}</code>
        <span>{info.summary}</span>
      </div>
      <div className="param-help-aliases">{m.help.aliases(info.aliases.join(m.listSeparator))}</div>
      {notes.map((note) => (
        <div key={note} className="param-help-note">
          {note}
        </div>
      ))}
    </>
  );
}

function FieldPage({ field }: Readonly<{ field: FieldName }>) {
  const info = useMessages().fields[field];
  return (
    <div className="param-help-head">
      <span className="param-help-title">{info.title}</span>
      <code className="param-name">{FIELD_LABELS[field]}</code>
      <span>{info.summary}</span>
    </div>
  );
}
