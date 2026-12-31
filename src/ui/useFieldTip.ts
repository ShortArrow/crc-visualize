import { useCallback, useEffect, useRef, useState, type FocusEvent, type MouseEvent } from "react";
import type { HelpTopic } from "./paramInfo";

export type TipTarget = Readonly<{ topic: HelpTopic; field: HTMLElement }>;

/** Time the pointer has to go from a name onto the tooltip before it closes. */
const CLOSE_DELAY_MS = 100;

/**
 * Which field's tooltip is open (spec chapter 7). The pointer opens one on a field's name and holds it while it is on that field or
 * the tooltip. Focus that came from Tab, an arrow key or a touch opens the focused field's, not focus from a mouse click, so a
 * clicked field does not cover the one above it. The pointer's tooltip goes over the focused one. Esc closes it.
 */
export function useFieldTip() {
  const [pointed, setPointed] = useState<TipTarget | undefined>(undefined);
  const [focused, setFocused] = useState<TipTarget | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const byKeyOrTouch = useRef(false);

  const keep = useCallback(() => window.clearTimeout(timer.current), []);
  const close = useCallback(() => {
    keep();
    setPointed(undefined);
    setFocused(undefined);
  }, [keep]);
  const leave = useCallback(() => {
    keep();
    timer.current = window.setTimeout(() => setPointed(undefined), CLOSE_DELAY_MS);
  }, [keep]);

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
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [close, keep]);

  /** For the element holding a field: focus inside it, and the pointer leaving it. */
  const field = (topic: HelpTopic) => ({
    onFocus: (e: FocusEvent<HTMLElement>) => {
      if (!byKeyOrTouch.current) return;
      byKeyOrTouch.current = false;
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
      keep();
      setPointed({ topic, field: e.currentTarget.parentElement! });
    },
  });

  return { target: pointed ?? focused, field, name, keep, leave, close };
}

export type FieldTipHandlers = Pick<ReturnType<typeof useFieldTip>, "field" | "name">;
