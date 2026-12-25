import type { LanguageCode } from "./config/languages";

const USES_DANDA = new Set<LanguageCode>(["hi", "bn", "pa", "or"]);

/**
 * Cleans up a translated sentence's punctuation, which the model gets wrong more
 * often than its words: consistent “ ” quotation marks that open and close where
 * the source's do, and full stops where English joins clauses with ; and :
 */
export function tidyTranslation(translation: string, source: string, lang: LanguageCode): string {
  const text = translation.trim();
  if (lang === "en") return text;
  return matchEnds(tidyStops(tidyQuotes(text), lang), source);
}

/** “ ” outside and ‘ ’ inside. For languages that don't use an apostrophe in words. */
export function tidyQuotes(text: string): string {
  let depth = 0;
  let previous = "";
  let result = "";
  for (const mark of text) {
    if (/[‘’“”'"]/.test(mark)) {
      const opens = /[‘“]/.test(mark) || (/['"]/.test(mark) && /^[\s(]?$/.test(previous));
      if (opens) depth++;
      result += opens ? (depth > 1 ? "‘" : "“") : depth > 1 ? "’" : "”";
      if (!opens) depth = Math.max(0, depth - 1);
    } else {
      result += mark;
    }
    previous = mark;
  }
  return result;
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
