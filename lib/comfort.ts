"use client";

import { DARK, SCALE, SIZE_KEY, SIZES, THEME_KEY } from "./config/site";
import { setStored, useStored } from "./stored";

/** The size of the text in a chapter, as a percentage. */
export function useTextSize() {
  const saved = Number(useStored(SIZE_KEY));
  return SIZES.includes(saved) ? saved : 100;
}

/** The next size up or down, if there is one. */
export const sizeBeside = (size: number, by: 1 | -1): number | undefined => SIZES[SIZES.indexOf(size) + by];

export function setTextSize(size: number) {
  setStored(SIZE_KEY, String(size));
  document.documentElement.style.setProperty(SCALE, String(size / 100));
}

export const useIsDark = () => useStored(THEME_KEY) === DARK;

/** For the whole app, not only the page the reader is on. */
export function setDark(dark: boolean) {
  setStored(THEME_KEY, dark ? DARK : "light");
  if (dark) document.documentElement.dataset.theme = DARK;
  else delete document.documentElement.dataset.theme;
}
