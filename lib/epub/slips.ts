import type { LanguageCode } from "../config/languages";
import { USES_DANDA } from "../punctuation";

/**
 * The same vowel sign or nasal mark twice in a row, as in "हैैं", in the scripts from Devanagari to
 * Malayalam. Marks that aren't alphabetic can mean something when they are doubled.
 */
const DOUBLED = /(?=[\u0900-\u0d7f])(?=\p{Alphabetic})(\p{M})\1+/gu;
/** A | typed for a danda comes straight after a word. With a space before it, it divides things. */
const BAR = /(?<=[\p{L}\p{M}])\|(?=[’”'")]*(?:\s|$))/gu;

/**
 * Puts right what is always a slip of whoever typed the book. Also returns a function that
 * tells where a position in the old text is in the new one.
 */
export function fixSlips(raw: string, lang: string): { text: string; moved: (position: number) => number } {
  /** Where the extra marks were. */
  const removed: number[] = [];
  const single = raw.replace(DOUBLED, (marks: string, mark: string, index: number) => {
    for (let at = index + mark.length; at < index + marks.length; at++) removed.push(at);
    return mark;
  });
  return {
    text: USES_DANDA.has(lang as LanguageCode) ? single.replace(BAR, "।") : single,
    moved: (position) => position - removed.filter((at) => at < position).length,
  };
}
