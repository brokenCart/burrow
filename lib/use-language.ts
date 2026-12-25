"use client";

import { LANGUAGES, type LanguageCode } from "./config/languages";
import { getStored, setStored, useStored } from "./stored";

const KEY = "burrow-language";

export const setLanguage = (lang: LanguageCode) => setStored(KEY, lang);

const valid = (saved: string | undefined) => (saved && saved in LANGUAGES ? (saved as LanguageCode) : "hi");

/** The same, for use outside rendering, where it is right from the start. */
export const currentLanguage = () => valid(getStored(KEY));

/** The language the reader picked. Pages are built in Hindi, then switch if needed. */
export function useLanguage(): LanguageCode {
  return valid(useStored(KEY));
}

/** The reader's language if the text exists in it, or else the first one that does. */
export function pickReady<T>(languages: Partial<Record<LanguageCode, T>>, wanted: LanguageCode) {
  const lang = languages[wanted] ? wanted : (Object.keys(languages)[0] as LanguageCode);
  return { lang, text: languages[lang]! };
}
