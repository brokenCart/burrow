import { LANGUAGES, type LanguageCode } from "../config/languages";

/** Three-letter codes, which some books use in place of "en" or "hi". */
const LONG_CODES: Record<string, LanguageCode> = {
  eng: "en", hin: "hi", ben: "bn", tam: "ta", tel: "te", kan: "kn", mal: "ml", mar: "mr", guj: "gu", pan: "pa", ori: "or", ory: "or",
};

/** What a book is marked with when nobody knows its language. */
export const UNKNOWN = "und";
/** Codes for unknown, several, none and unlisted. */
const NO_LANGUAGE = new Set([UNKNOWN, "mul", "zxx", "mis"]);

/**
 * The language a book says it is in, as a short code: "en" for "en-GB", "eng" and "English".
 * A language that Burrow can't read keeps its own code.
 */
export function bookLanguage(declared: string | undefined): string {
  const code = (declared ?? "").trim().toLowerCase().match(/^([a-z]+)(?:[-_]\S*)?$/)?.[1] ?? UNKNOWN;
  const named = (Object.keys(LANGUAGES) as LanguageCode[]).find((lang) => LANGUAGES[lang].english.toLowerCase() === code);
  if (named) return named;
  if (code.length < 2 || code.length > 3 || NO_LANGUAGE.has(code)) return UNKNOWN;
  return LONG_CODES[code] ?? code;
}
