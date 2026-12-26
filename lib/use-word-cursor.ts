"use client";

import { type KeyboardEvent, type RefObject, useCallback, useLayoutEffect, useRef, useState } from "react";
import { type Arrow, isSameWord, placedWords, type TappedWord, wordToward } from "./page-text";

const ARROWS: Record<string, Arrow> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };

/** Room for the hint along the bottom of the screen. */
const HINT = 96;

const headerBottom = (page: HTMLElement) => page.previousElementSibling?.getBoundingClientRect().bottom ?? 0;

/**
 * Lets a keyboard reach every word of a text. The text is one stop for the Tab key, and the arrow
 * keys move from word to word in it. Only the word they are on is a control, not all of them.
 */
export function useWordCursor(root: RefObject<HTMLElement | null>, onOpen: (word: TappedWord) => void, onMove: () => void) {
  const [cursor, setCursor] = useState<TappedWord>();
  const element = useRef<HTMLSpanElement>(null);
  /** The browser would scroll as well, but it doesn't know what covers the top and bottom of the screen. */
  const focus = useCallback(() => {
    if (!element.current || !root.current) return;
    element.current.focus({ preventScroll: true });
    const { top, bottom } = element.current.getBoundingClientRect();
    const above = top - headerBottom(root.current) - 8;
    const below = bottom - innerHeight + HINT;
    if (above < 0 || below > 0) window.scrollBy({ top: above < 0 ? above : below, behavior: "instant" });
  }, [root]);
  useLayoutEffect(() => {
    if (cursor) focus();
  }, [cursor, focus]);

  /** Starts at the first word on the screen, below the header. */
  function start() {
    const page = root.current;
    if (!page) return;
    const top = headerBottom(page) - page.getBoundingClientRect().top;
    const words = placedWords(page);
    setCursor(words.find(({ boxes }) => boxes[0] && boxes[0].top >= top) ?? words[0]);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!cursor || !root.current || event.target !== element.current) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault(); // or Space would scroll the page
      return onOpen(cursor);
    }
    const arrow = ARROWS[event.key];
    if (!arrow) return;
    event.preventDefault();
    const words = placedWords(root.current);
    const next = wordToward(words, words.findIndex((word) => isSameWord(word, cursor)), arrow);
    if (!next) return;
    onMove();
    setCursor(next);
  }

  return {
    cursor,
    /** For the element that shows the word. */
    element,
    /** Goes back to the word, if there is one. */
    focus,
    clear: useCallback(() => setCursor(undefined), []),
    start,
    onKeyDown,
  };
}
