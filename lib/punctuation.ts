import type { LanguageCode } from "./config/languages";

/** Languages that end a sentence with । */
export const USES_DANDA = new Set<LanguageCode>(["hi", "bn", "pa", "or"]);

/**
 * Cleans up a translated sentence's punctuation, which the model gets wrong more
 * often than its words: consistent “ ” quotation marks that open and close where
 * the source's do, and full stops where English joins clauses with ; and :
 */
export function tidyTranslation(translation: string, source: string, lang: LanguageCode): string {
  const text = translation.trim();
  if (lang === "en") return text;
  return matchEnds(tidyStops(tidyQuotes(text, lang), lang), source);
}

/**
 * An apostrophe is part of the word in Odia (ତା’ର, ତା’) and Punjabi (’ਤੇ, ’ਚ).
 * English has it before a word (’em) and after a number (1860’s). Between two letters, it is one in any language.
 */
const APOSTROPHE = /(?<=[\p{L}\p{M}])['’](?=\p{L})/gu;
const APOSTROPHES: Partial<Record<LanguageCode, RegExp>> = {
  en: /(?<=[\p{L}\p{M}\p{N}])['’](?=\p{L})|(?<=^|[\s“(—])’(?=[\p{L}\p{N}])/gu,
  or: /(?<=[\p{L}\p{M}])['’](?=\p{L})|(?<=(?<![\p{L}\p{M}])ତା)['’]/gu,
  pa: /(?<=[\p{L}\p{M}])['’](?=\p{L})|(?<=^|\s)['’‘](?=(?:ਤੇ|ਚ|ਚੋਂ|ਤੋਂ)(?![\p{L}\p{M}]))/gu,
};

/** “ ” outside and ‘ ’ inside, leaving apostrophes alone. */
export function tidyQuotes(raw: string, lang: LanguageCode): string {
  // Set aside as a character that no book uses.
  const text = raw.replace(APOSTROPHES[lang] ?? APOSTROPHE, "\uE000");
  /** The marks that began the quotations which are still open. */
  const open: string[] = [];
  let previous = "";
  let result = "";
  for (const mark of text) {
    // As in “the horses’ feet”: right after a word, it only ends a quotation that a single mark began.
    const isEnglishApostrophe = lang === "en" && /['’]/.test(mark) && /[\p{L}\p{N}]/u.test(previous) && !/['‘]/.test(open.at(-1) ?? "");
    if (isEnglishApostrophe) {
      result += "’";
    } else if (/[‘’“”'"]/.test(mark)) {
      const opens = /[‘“]/.test(mark) || (/['"]/.test(mark) && /^[\s(]?$/.test(previous));
      if (opens) open.push(mark);
      result += opens ? (open.length > 1 ? "‘" : "“") : open.length > 1 ? "’" : "”";
      if (!opens) open.pop();
    } else {
      result += mark;
    }
    previous = mark;
  }
  return result.replaceAll("\uE000", "’");
}

function tidyStops(text: string, lang: LanguageCode): string {
  if (!USES_DANDA.has(lang)) return text;
  return text
    .replace(/([!?।]”),$/, "$1")
    .replace(/;(?=\s|$)/g, "।")
    .replace(/:(?=\s[^“‘])/g, "।")
    .replace(/([!?।]”)।/g, "$1");
}

/** Adds or removes the quotation marks and bracket at either end, to match the source. */
function matchEnds(text: string, source: string): string {
  const opens = (s: string) => s.match(/[‘“]/g)?.length ?? 0;
  // A ’ before a letter is an apostrophe, not the end of a quotation.
  const closes = (s: string) => s.match(/”|’(?!\p{L})/gu)?.length ?? 0;
  const sourceCloses = /[’”][.,;:!?]?$/.test(source);

  // If the translation has a quotation somewhere else, the words were reordered: leave it.
  if (/^[‘“]/.test(source) && opens(text) === 0) text = `“${text}`;
  const unclosed = opens(text) > closes(text) || closes(text) === 0;
  if (sourceCloses && unclosed && !/”[।.]?$/.test(text)) text = `${text}”`;
  if (!sourceCloses && closes(text) > closes(source)) text = text.replace(/”$/, "");
  if (/\)$/.test(source) && !/\)$/.test(text)) text = `${text})`;
  return text;
}
