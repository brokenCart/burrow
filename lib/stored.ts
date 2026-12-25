"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const values = new Map<string, string | undefined>();

function read(key: string) {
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
  if (read(key) === value) return;
  values.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // As above.
  }
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

/** Undefined while the page is being built, and when nothing is saved. */
export const useStored = (key: string) =>
  useSyncExternalStore(
    subscribe,
    () => read(key),
    () => undefined,
  );

/** Where the reader has got to in a book: the address of a card. */
export const placeKey = (bookId: string) => `burrow-place-${bookId}`;
