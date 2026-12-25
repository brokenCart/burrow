"use client";

import { useSyncExternalStore } from "react";
import { LANGUAGES, type LanguageCode } from "./config/languages";

const KEY = "burrow-language";
const DEFAULT: LanguageCode = "hi";
const listeners = new Set<() => void>();
let current: LanguageCode | undefined;

function read(): LanguageCode {
  if (current) return current;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && saved in LANGUAGES) return (current = saved as LanguageCode);
  } catch {
    // Storage can be blocked; the choice then lasts until the app closes.
  }
  return (current = DEFAULT);
}

export function setLanguage(lang: LanguageCode) {
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // As above.
  }
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

/** The language the reader picked. Pages are built in Hindi, then switch if needed. */
export const useLanguage = () => useSyncExternalStore(subscribe, read, () => DEFAULT);

/** The reader's language if the text exists in it, or else the first one that does. */
export function pickReady<T>(languages: Partial<Record<LanguageCode, T>>, wanted: LanguageCode) {
  const lang = languages[wanted] ? wanted : (Object.keys(languages)[0] as LanguageCode);
  return { lang, text: languages[lang]! };
}
