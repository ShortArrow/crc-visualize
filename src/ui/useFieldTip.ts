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
 * closes it, and F1 shows the focused field's again.
 */
export function useFieldTip() {
  const [pointed, setPointed] = useState<TipTarget | undefined>(undefined);
  const [focused, setFocused] = useState<TipTarget | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const opening = useRef<number | undefined>(undefined);
  /** The field whose name the pointer is about to open, so that moving on that name does not start the delay again. */
  const openingFor = useRef<HTMLElement | undefined>(undefined);
  /** The field the focus is in, however it came there. */
  const within = useRef<TipTarget | undefined>(undefined);
  const byKeyOrTouch = useRef(false);
  /** Where the pointer last was, and where it was when a tooltip last closed, as "x,y". */
  const pointerAt = useRef("");
  const closedAt = useRef<string | undefined>(undefined);
  /** Counts focus arrivals: one renders the tooltip again even when nothing else changes, so that it describes the control. */
  const [, setArrivals] = useState(0);

  const keep = useCallback(() => window.clearTimeout(timer.current), []);
  const stay = useCallback(() => {
    window.clearTimeout(opening.current);
    openingFor.current = undefined;
  }, []);
  const close = useCallback(() => {
    closedAt.current = pointerAt.current;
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
      else if (e.key === "F1" && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        // A field removed with its panel gets no blur, so the focus is asked again.
        if (!within.current?.field.contains(document.activeElement)) return;
        e.preventDefault();
        stay();
        setPointed(undefined);
        setFocused(within.current);
      } else if ((e.key === "Tab" || e.key.startsWith("Arrow")) && !e.altKey && !e.ctrlKey && !e.metaKey)
        byKeyOrTouch.current = true;
    };
    // A window coming back focuses the field again, which no key or touch of this moment did.
    const onWindowBlur = () => {
      byKeyOrTouch.current = false;
    };
    const onMove = (e: PointerEvent) => {
      pointerAt.current = `${e.clientX},${e.clientY}`;
    };
    const onPointer = (e: PointerEvent) => {
      onMove(e);
      byKeyOrTouch.current = e.pointerType === "touch";
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("pointermove", onMove, true);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      keep();
      stay();
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [close, keep, stay]);

  /** For the element holding a field: focus inside it, and the pointer leaving it. */
  const field = (topic: HelpTopic) => ({
    onFocus: (e: FocusEvent<HTMLElement>) => {
      within.current = { topic, field: e.currentTarget };
      setArrivals((n) => n + 1);
      if (!byKeyOrTouch.current) return;
      byKeyOrTouch.current = false;
      stay();
      setPointed(undefined);
      setFocused(within.current);
    },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (e.currentTarget.contains(e.relatedTarget)) return;
      within.current = undefined;
      setFocused(undefined);
    },
    onMouseEnter: (e: MouseEvent<HTMLElement>) => {
      // Back onto the field whose tooltip the pointer opened, before it closed.
      if (pointed?.field === e.currentTarget) keep();
    },
    onMouseLeave: leave,
  });
  /** For the field's name, a child of the element holding the field. */
  const name = (topic: HelpTopic) => ({
    // A move, not an enter: a name that comes to lie under a resting pointer, as when a tooltip closes, opens nothing. A
    // browser may report a move where the pointer already was, so the place is compared too.
    onMouseMove: (e: MouseEvent<HTMLElement>) => {
      if (closedAt.current === `${e.clientX},${e.clientY}`) return;
      closedAt.current = undefined;
      const target = { topic, field: e.currentTarget.parentElement! };
      if (openingFor.current === target.field) return;
      stay();
      openingFor.current = target.field;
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
