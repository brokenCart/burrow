"use client";

import { LANGUAGES, type LanguageCode } from "./config/languages";
import { setStored, useStored } from "./stored";

const KEY = "burrow-language";

export const setLanguage = (lang: LanguageCode) => setStored(KEY, lang);

/** The language the reader picked. Pages are built in Hindi, then switch if needed. */
export function useLanguage(): LanguageCode {
  const saved = useStored(KEY);
  return saved && saved in LANGUAGES ? (saved as LanguageCode) : "hi";
}

/** The reader's language if the text exists in it, or else the first one that does. */
export function pickReady<T>(languages: Partial<Record<LanguageCode, T>>, wanted: LanguageCode) {
  const lang = languages[wanted] ? wanted : (Object.keys(languages)[0] as LanguageCode);
  return { lang, text: languages[lang]! };
}
