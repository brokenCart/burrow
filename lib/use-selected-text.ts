"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import {
  browserSelection,
  nearestWord,
  partsBetween,
  type PlacedWord,
  placedWords,
  type Selected,
  wordAt,
} from "./page-text";

/** How long a finger rests on a word before it is selected, and how far it may slip meanwhile. */
const PRESS_MS = 450;
const SLIP = 10;
/** Close to the edge of the screen, dragging scrolls the page. */
const EDGE = 56;

/** One drag: the words it can reach, and the one that stays put. */
type Drag = { side: Selected["side"]; words: PlacedWord[]; anchor: number };

type Root = RefObject<HTMLElement | null>;

/** What a drag selects when it gets to a point on the screen. */
function selectedUpTo(root: Root, drag: Drag | null, x: number, y: number): Selected | undefined {
  if (!root.current || !drag) return;
  const page = root.current.getBoundingClientRect();
  const word = nearestWord(drag.words, x - page.left, y - page.top);
  return word < 0 ? undefined : { side: drag.side, parts: partsBetween(drag.words, drag.anchor, word) };
}

/** How far to scroll at a time when a drag is at this height: up, down or not at all. */
function scrollAt(root: Root, y: number) {
  const header = root.current?.previousElementSibling?.getBoundingClientRect().bottom ?? 0;
  return y < header + EDGE ? -6 : y > innerHeight - EDGE ? 6 : 0;
}

/**
 * What the reader has selected inside an element.
 *
 * With a mouse or a keyboard the browser selects, and this follows. With a finger it
 * selects by itself, because phones would add their own handles and menu on top of ours.
 */
export function useSelectedText(root: Root) {
  const [selected, setSelected] = useState<Selected>();
  /** While something is being dragged, the bar of buttons stays out of the way. */
  const [dragging, setDragging] = useState(false);
  /** The selection is ours, and not the browser's. */
  const ours = useRef(false);
  const drag = useRef<Drag>(null);
  const scroller = useRef(0);

  const clear = useCallback(() => {
    ours.current = false;
    setSelected(undefined);
    if (getSelection()?.isCollapsed === false) getSelection()!.removeAllRanges();
  }, []);

  const start = useCallback((next: Drag) => {
    drag.current = next;
    ours.current = true;
    getSelection()?.removeAllRanges();
    setDragging(true);
  }, []);

  /** Selects up to the word nearest to a point, and keeps scrolling while that is at the edge of the screen. */
  const moveTo = useCallback(
    (x: number, y: number) => {
      cancelAnimationFrame(scroller.current);
      const reach = () => {
        const next = selectedUpTo(root, drag.current, x, y);
        if (next) setSelected(next);
      };
      reach();
      const by = scrollAt(root, y);
      if (!by) return;
      const step = () => {
        if (!drag.current) return;
        window.scrollBy({ top: by, behavior: "instant" });
        reach();
        scroller.current = requestAnimationFrame(step);
      };
      scroller.current = requestAnimationFrame(step);
    },
    [root],
  );

  const stop = useCallback(() => {
    cancelAnimationFrame(scroller.current);
    drag.current = null;
    setDragging(false);
  }, []);

  // Follows the browser's own selection.
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = root.current ? browserSelection(root.current) : undefined;
        if (next) ours.current = false;
        if (next || !ours.current) setSelected(next);
      });
    };
    const press = (event: PointerEvent) => {
      const element = root.current;
      if (!element) return;
      const finger = event.pointerType === "touch";
      // Some devices have both, so the last one used decides who selects.
      element.style.userSelect = element.style.webkitUserSelect = finger ? "none" : "text";
      const onControls = event.target instanceof Element && event.target.closest("[data-selection-controls]");
      if (finger || onControls || !element.contains(event.target as Node)) return;
      setDragging(true);
    };
    const release = () => {
      if (!drag.current) setDragging(false);
    };
    document.addEventListener("selectionchange", follow);
    document.addEventListener("pointerdown", press);
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", release);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", follow);
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", release);
    };
  }, [root]);

  // Resting a finger on a word selects it, and moving on selects more.
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let from = { x: 0, y: 0 };
    let selecting = false;

    const down = (event: TouchEvent) => {
      clearTimeout(timer);
      const { clientX: x, clientY: y } = event.touches[0]!;
      if (event.touches.length > 1 || !(event.target as Element).closest("[data-sentence]")) return;
      from = { x, y };
      timer = setTimeout(() => {
        const word = wordAt(x, y);
        if (!word) return;
        const words = placedWords(element, word.side);
        const anchor = words.findIndex((w) => w.sentenceId === word.sentenceId && w.start === word.start);
        selecting = true;
        start({ side: word.side, words, anchor });
        setSelected({ side: word.side, parts: partsBetween(words, anchor, anchor) });
      }, PRESS_MS);
    };
    const move = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.touches[0]!;
      if (selecting) {
        event.preventDefault(); // or the page would scroll
        moveTo(x, y);
      } else if (Math.hypot(x - from.x, y - from.y) > SLIP) {
        clearTimeout(timer);
      }
    };
    const up = (event: TouchEvent) => {
      clearTimeout(timer);
      if (!selecting) return;
      selecting = false;
      if (event.cancelable) event.preventDefault(); // or it would count as a tap
      stop();
    };
    const menu = (event: Event) => {
      if (selecting) event.preventDefault();
    };
    element.addEventListener("touchstart", down, { passive: true });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", up);
    element.addEventListener("touchcancel", up);
    element.addEventListener("contextmenu", menu);
    return () => {
      clearTimeout(timer);
      stop();
      element.removeEventListener("touchstart", down);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", up);
      element.removeEventListener("touchcancel", up);
      element.removeEventListener("contextmenu", menu);
    };
  }, [root, start, moveTo, stop]);

  useEffect(() => {
    if (!selected) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") clear();
    };
    // A click anywhere else puts our selection away, as it does the browser's.
    const click = (event: MouseEvent) => {
      if (ours.current && !(event.target as Element).closest("[data-selection-controls]")) clear();
    };
    document.addEventListener("keydown", key);
    document.addEventListener("click", click);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("click", click);
    };
  }, [selected, clear]);

  return {
    selected,
    dragging,
    clear,
    /** Whether a tap only puts the selection away. */
    isOurs: () => ours.current,
    handles: {
      /** Takes hold of one end of the selection. The other end stays put. */
      grab(end: "start" | "end") {
        if (!selected || !root.current) return;
        const words = placedWords(root.current, selected.side);
        const covered = words.flatMap((word, i) =>
          selected.parts.some((p) => p.sentenceId === word.sentenceId && word.start < p.end && p.start < word.end) ? [i] : [],
        );
        const anchor = end === "start" ? covered.at(-1) : covered[0];
        if (anchor !== undefined) start({ side: selected.side, words, anchor });
      },
      moveTo,
      stop,
    },
  };
}
