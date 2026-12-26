"use client";

import { useSyncExternalStore } from "react";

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
}

export function forgetPlace(bookId: string) {
  forget(placeKey(bookId));
  forget(readKey(bookId));
}
