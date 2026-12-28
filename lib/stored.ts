"use client";

import { useSyncExternalStore } from "react";
import type { Moves } from "./move-book";

const listeners = new Set<() => void>();
const values = new Map<string, string | undefined>();

/** Reads a remembered choice. In components, use useStored. */
export function getStored(key: string) {
  if (!values.has(key)) {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(key);
    } catch {
      // Storage can be blocked; choices then last until the app closes.
    }
    values.set(key, saved ?? undefined);
  }
  return values.get(key);
}

/**
 * What the reader does with their books in another tab counts here too, or this one would write over
 * it. How a tab looks and its language stay as they are until the reader changes them in it.
 */
const ABOUT_READING = /^burrow-(place|read|finished|opened)-|^burrow-days$/;
if (typeof window !== "undefined") {
  window.addEventListener("storage", ({ key }) => {
    const changed = [...values.keys()].filter((one) => ABOUT_READING.test(one) && (key === null || key === one));
    changed.forEach((one) => values.delete(one));
    if (changed.length) listeners.forEach((notify) => notify());
  });
}

/** Remembers a small choice on this device. */
export function setStored(key: string, value: string) {
  if (getStored(key) === value) return;
  values.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // As above.
  }
  listeners.forEach((notify) => notify());
}

export function forget(key: string) {
  values.set(key, undefined);
  try {
    localStorage.removeItem(key);
  } catch {
    // As above.
  }
  listeners.forEach((notify) => notify());
}

export const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

/** Undefined while the page is being built, and when nothing is saved. */
export const useStored = (key: string) =>
  useSyncExternalStore(
    subscribe,
    () => getStored(key),
    () => undefined,
  );

/** Where the reader has got to in a book: the address of a card. */
export const placeKey = (bookId: string) => `burrow-place-${bookId}`;

/** When the reader was last in a book, for the top of the library. */
const readKey = (bookId: string) => `burrow-read-${bookId}`;
export const lastReadAt = (bookId: string) => Number(getStored(readKey(bookId)) ?? 0);

export function setPlace(bookId: string, place: string) {
  setStored(placeKey(bookId), place);
  setStored(readKey(bookId), String(Date.now()));
  countToday();
}

export function forgetPlace(bookId: string) {
  forget(placeKey(bookId));
  forget(readKey(bookId));
  forget(finishedKey(bookId));
  forget(openedKey(bookId));
}

/** A list that is kept as text. Anything else in its place counts as an empty one. */
function toList(saved: string | undefined): string[] {
  try {
    const list: unknown = JSON.parse(saved ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Adds something to a kept list, and says whether it is new there. */
function addTo(key: string, item: string) {
  const list = toList(getStored(key));
  if (list.includes(item)) return false;
  setStored(key, JSON.stringify([...list, item]));
  return true;
}

/** The chapters of a book that the reader has read to the end, in any language. */
const finishedKey = (bookId: string) => `burrow-finished-${bookId}`;
export const useFinished = (bookId: string) => toList(useStored(finishedKey(bookId)));
/** Returns true the first time. */
export const finishChapter = (bookId: string, chapterId: string) => addTo(finishedKey(bookId), chapterId);

/** The cards whose text the reader has opened, for someone who reads a chapter one passage at a time. */
const openedKey = (bookId: string) => `burrow-opened-${bookId}`;
export const openedPassage = (bookId: string, cardId: string) => void addTo(openedKey(bookId), cardId);
export function openedAll(bookId: string, cardIds: string[]) {
  const opened = toList(getStored(openedKey(bookId)));
  return cardIds.every((id) => opened.includes(id));
}

/** Moves the reader's place, and what they have finished and opened, to where that is in a new copy of the book. */
export function movePlace(bookId: string, moves: Pick<Moves, "address" | "card" | "finished">) {
  const place = getStored(placeKey(bookId));
  if (place) setStored(placeKey(bookId), moves.address(place));
  const change = (key: string, moved: (list: string[]) => string[]) => {
    if (getStored(key)) setStored(key, JSON.stringify(moved(toList(getStored(key)))));
  };
  change(finishedKey(bookId), moves.finished);
  change(openedKey(bookId), (cards) => cards.flatMap((id) => moves.card(id) ?? []));
}

/** On how many days the reader has read, and the last of them: "3 2026-12-27". */
const DAYS_KEY = "burrow-days";
const toDays = (saved: string | undefined) => Number.parseInt(saved ?? "") || 0;
export const useReadingDays = () => toDays(useStored(DAYS_KEY));

function countToday() {
  const saved = getStored(DAYS_KEY);
  const now = new Date();
  // The reader's own day, not the one in London.
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  if (saved?.split(" ")[1] !== today) setStored(DAYS_KEY, `${toDays(saved) + 1} ${today}`);
}
