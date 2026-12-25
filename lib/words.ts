import type { LanguageCode } from "./config/languages";

export type Word = { text: string; start: number; end: number };

const segmenters = new Map<string, Intl.Segmenter>();

/** The words in a text, without spaces and punctuation. */
export function wordsIn(text: string, lang: string): Word[] {
  let segmenter = segmenters.get(lang);
  if (!segmenter) segmenters.set(lang, (segmenter = new Intl.Segmenter(lang, { granularity: "word" })));
  return [...segmenter.segment(text)]
    .filter((part) => part.isWordLike)
    .map((part) => ({ text: part.segment, start: part.index, end: part.index + part.segment.length }));
}

/** How a word is looked up, so that "The" and "the" share a meaning. */
export const wordKey = (word: string) => word.normalize("NFC").toLowerCase();

/** What a tapped word means. */
export type Meaning = {
  /** The matching word in the other language of the page. Some words have none. */
  match?: string;
  /** A short explanation in the reader's language. */
  text: string;
};

/** Meanings prepared ahead of time: by the word's language, then by wordKey. */
export type Meanings = Partial<Record<LanguageCode, Record<string, Meaning>>>;
