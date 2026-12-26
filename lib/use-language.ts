"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { LANGUAGES, type LanguageCode } from "./config/languages";
import { LANGUAGE_KEY as KEY } from "./config/site";
import { getStored, setStored, subscribe } from "./stored";

export const setLanguage = (lang: LanguageCode) => setStored(KEY, lang);

const isLanguage = (code: string | undefined): code is LanguageCode => code !== undefined && code in LANGUAGES;

/**
 * The best guess before the reader has picked a language, from the ones their browser asks for.
 * Many phones in India list English first, so an Indian language anywhere in the list wins.
 */
export function guessLanguage(wanted: readonly string[]): LanguageCode {
  const known = wanted.map((tag) => tag.toLowerCase().split("-")[0]).filter(isLanguage);
  return known.find((lang) => lang !== "en") ?? known[0] ?? "hi";
}

/** The reader's language, for use outside rendering, where it is right from the start. */
export function currentLanguage(): LanguageCode {
  const saved = getStored(KEY);
  return isLanguage(saved) ? saved : guessLanguage(navigator.languages);
}

/** The language the reader picked, or a guess. Pages are built in Hindi, then switch if needed. */
export const useLanguage = (): LanguageCode => useSyncExternalStore(subscribe, currentLanguage, () => "hi");

const hasChosen = () => isLanguage(getStored(KEY));

/** Whether the reader has picked a language on this device. Taken as true while the page is being built. */
export const useHasChosen = () => useSyncExternalStore(subscribe, hasChosen, () => true);

/** Shows the page that HOLD_PAGE hid, once what is on it is right for this reader. */
export function useShowPage() {
  const lang = useLanguage();
  const chosen = useHasChosen();
  // A layout effect, so that the page is first drawn when it is right.
  useLayoutEffect(() => {
    if (lang === currentLanguage() && chosen === hasChosen()) delete document.documentElement.dataset.waiting;
  }, [lang, chosen]);
}

/** The reader's language if the text exists in it, or else the first one that does. */
export function pickReady<T>(languages: Partial<Record<LanguageCode, T>>, wanted: LanguageCode) {
  const lang = languages[wanted] ? wanted : (Object.keys(languages)[0] as LanguageCode);
  return { lang, text: languages[lang]! };
}
