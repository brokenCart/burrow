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

/** Finds a letter of a script. */
export const lettersIn = (script: string, flags = "u") =>
  new RegExp(`\\p{Script=${script === "Odia" ? "Oriya" : script}}`, flags);

const scriptOf = (lang: LanguageCode) => LANGUAGES[lang].script;

/** Common words that only one of the two languages in Devanagari has. */
const DEVANAGARI_WORDS = {
  hi: new Set("है हैं और में था थी थे को से नहीं".split(" ")),
  mr: new Set("आहे आहेत आणि मध्ये होता होती होते ला नाही तो".split(" ")),
};

/** Hindi or Marathi, or neither if the text isn't clearly one of them. */
function devanagariLanguage(text: string): string {
  const words = text.match(/[\p{L}\p{M}]+/gu) ?? [];
  const share = (lang: "hi" | "mr") => words.filter((word) => DEVANAGARI_WORDS[lang].has(word)).length / words.length;
  const [hi, mr] = [share("hi"), share("mr")];
  if (Math.max(hi, mr) < 0.03 || Math.max(hi, mr) < 3 * Math.min(hi, mr)) return UNKNOWN;
  return hi > mr ? "hi" : "mr";
}

/**
 * The language a book is really in. Some programs mark every book as English, so the label is
 * only believed if the text is in that language's script. Unknown if the text can't settle it.
 */
export function checkedLanguage(labelled: string, text: string): string {
  // A language that Burrow can't read may share a script with one that it can.
  if (!(labelled in LANGUAGES)) return labelled;
  const count = (script: string) => text.match(lettersIn(script, "gu"))?.length ?? 0;
  const scripts = [...new Set(Object.values(LANGUAGES).map(({ script }) => script))];
  const [most, letters] = scripts.map((script) => [script, count(script)] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
  if (letters === 0 || most === scriptOf(labelled as LanguageCode)) return labelled;
  if (most === "Devanagari") return devanagariLanguage(text);
  // Many languages are written in Latin letters.
  if (most === "Latin") return UNKNOWN;
  return (Object.keys(LANGUAGES) as LanguageCode[]).find((lang) => scriptOf(lang) === most)!;
}
