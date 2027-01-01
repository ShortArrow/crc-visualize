import { useCallback, useEffect, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import type { HelpTopic } from "./paramInfo";

export type TipTarget = Readonly<{ topic: HelpTopic; field: HTMLElement }>;

/** Time the pointer has to go from a name onto the tooltip before it closes. */
const CLOSE_DELAY_MS = 100;
/** Time the pointer rests on a name before its tooltip opens, so that passing across it opens nothing. */
const OPEN_DELAY_MS = 300;

/**
 * Which field's tooltip is open (spec chapter 7). The pointer opens one on a field's name and holds it while it is on that field or
 * the tooltip. Focus that came from Tab, an arrow key or a touch opens the focused field's, not focus from a mouse click, so a
 * clicked field does not cover the one above it. The pointer's tooltip goes over the focused one. Esc or a click on the tooltip
 * closes it.
 */
export function useFieldTip() {
  const [pointed, setPointed] = useState<TipTarget | undefined>(undefined);
  const [focused, setFocused] = useState<TipTarget | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const opening = useRef<number | undefined>(undefined);
  const byKeyOrTouch = useRef(false);

  const keep = useCallback(() => window.clearTimeout(timer.current), []);
  const stay = useCallback(() => window.clearTimeout(opening.current), []);
  const close = useCallback(() => {
    keep();
    stay();
    setPointed(undefined);
    setFocused(undefined);
  }, [keep, stay]);
  const leave = useCallback(() => {
    keep();
    stay();
    timer.current = window.setTimeout(() => setPointed(undefined), CLOSE_DELAY_MS);
  }, [keep, stay]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if ((e.key === "Tab" || e.key.startsWith("Arrow")) && !e.altKey && !e.ctrlKey && !e.metaKey)
        byKeyOrTouch.current = true;
    };
    // A window coming back focuses the field again, which no key or touch of this moment did.
    const onWindowBlur = () => {
      byKeyOrTouch.current = false;
    };
    const onPointer = (e: PointerEvent) => {
      byKeyOrTouch.current = e.pointerType === "touch";
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      keep();
      stay();
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [close, keep, stay]);

  /** For the element holding a field: focus inside it, and the pointer leaving it. */
  const field = (topic: HelpTopic) => ({
    onFocus: (e: FocusEvent<HTMLElement>) => {
      if (!byKeyOrTouch.current) return;
      byKeyOrTouch.current = false;
      stay();
      setPointed(undefined);
      setFocused({ topic, field: e.currentTarget });
    },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setFocused(undefined);
    },
    onMouseEnter: (e: MouseEvent<HTMLElement>) => {
      // Back onto the field whose tooltip the pointer opened, before it closed.
      if (pointed?.field === e.currentTarget) keep();
    },
    onMouseLeave: leave,
  });
  /** For the field's name, a child of the element holding the field. */
  const name = (topic: HelpTopic) => ({
    onMouseEnter: (e: MouseEvent<HTMLElement>) => {
      const target = { topic, field: e.currentTarget.parentElement! };
      stay();
      opening.current = window.setTimeout(() => {
        keep();
        setPointed(target);
      }, OPEN_DELAY_MS);
    },
    // Off the name before the delay ran out, even onto its own input, the pointer was only passing.
    onMouseLeave: stay,
  });

  return { target: pointed ?? focused, field, name, keep, leave, close };
}

export type FieldTipHandlers = Pick<ReturnType<typeof useFieldTip>, "field" | "name">;
