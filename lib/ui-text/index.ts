import type { LanguageCode } from "../config/languages";
import { bn } from "./bn";
import { en } from "./en";
import { gu } from "./gu";
import { hi, type UiText } from "./hi";
import { kn } from "./kn";
import { ml } from "./ml";
import { mr } from "./mr";
import { or } from "./or";
import { pa } from "./pa";
import { ta } from "./ta";
import { te } from "./te";

const TEXTS: Record<LanguageCode, UiText> = { bn, en, gu, hi, kn, ml, mr, or, pa, ta, te };

/** The interface in a language, and the language itself for labelling it. */
export const uiText = (lang: LanguageCode) => ({ lang, t: TEXTS[lang] });
