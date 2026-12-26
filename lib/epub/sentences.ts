import type { TextRange } from "../types";

/** Sentences longer than this are also split at semicolons. */
const LONG_SENTENCE_WORDS = 30;
/** No sentence is longer than this, in characters. A list without full stops can fill a page, which is too much to translate at once. */
const MOST_CHARACTERS = 1000;
/** Pieces shorter than this join a neighbour: "Oh dear!" is not worth its own ID. */
const MIN_WORDS = 3;
/** A quote shorter than this, still open, keeps going into the next sentence. */
const MIN_OPEN_QUOTE_WORDS = 5;

const ABBREVIATION =
  /(?:^|[\s(‘“'"])(?:Mr|Mrs|Ms|Dr|St|Prof|Rev|Hon|Capt|Col|Gen|Lt|Sgt|Jr|Sr|vs|etc|e\.g|i\.e|No|Vol|[A-Z])\.\s*$/;
/** A lowercase start means the sentence is still going: "‘Oh dear!’ she said." */
const CONTINUES = /^[\s‘’“”'"(—–-]*\p{Ll}/u;

const wordCount = (text: string) => text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu)?.length ?? 0;

/**
 * True for "…say to itself, ‘Oh dear! ", where the quote has barely started.
 * Splitting there would cut the line "Oh dear! Oh dear! I shall be late!" in two.
 */
function endsJustInsideQuote(text: string): boolean {
  const quote = text.match(/\p{L}.*\s[‘“]([^‘’“”]*)$/su);
  return quote !== null && wordCount(quote[1]!) < MIN_OPEN_QUOTE_WORDS;
}

/**
 * Splits a paragraph into sentence ranges. Together the ranges cover every
 * non-space character, in order.
 */
export function splitSentences(text: string, lang: string): TextRange[] {
  const segments = [...new Intl.Segmenter(lang, { granularity: "sentence" }).segment(text)];

  const whole: TextRange[] = [];
  for (const { index, segment } of segments) {
    const previous = whole.at(-1);
    const joins =
      previous &&
      (CONTINUES.test(segment) ||
        ABBREVIATION.test(text.slice(previous[0], previous[1])) ||
        endsJustInsideQuote(text.slice(previous[0], previous[1])));
    if (joins) previous[1] = index + segment.length;
    else whole.push([index, index + segment.length]);
  }

  return joinShort(text, whole)
    .flatMap((range) => splitAtSemicolons(text, range))
    .flatMap((range) => splitTooLong(text, range))
    .map((range) => trim(text, range))
    .filter(([start, end]) => end > start);
}

function splitAtSemicolons(text: string, range: TextRange): TextRange[] {
  const [start, end] = range;
  if (wordCount(text.slice(start, end)) <= LONG_SENTENCE_WORDS) return [range];

  const pieces: TextRange[] = [];
  let from = start;
  for (const match of text.slice(start, end).matchAll(/;[’”)]*\s+/g)) {
    const to = start + match.index + match[0].length;
    pieces.push([from, to]);
    from = to;
  }
  if (from < end) pieces.push([from, end]);
  return joinShort(text, pieces);
}

/** Cuts at the last comma that fits, or else the last space, or else anywhere between two letters. */
function splitTooLong(text: string, [start, end]: TextRange): TextRange[] {
  const pieces: TextRange[] = [];
  let from = start;
  while (end - from > MOST_CHARACTERS) {
    const part = text.slice(from, from + MOST_CHARACTERS);
    // Not so early that a tiny piece is left.
    const after = (pattern: RegExp) => {
      const last = [...part.matchAll(pattern)].at(-1);
      return last && last.index > MOST_CHARACTERS / 4 ? last.index + last[0].length : 0;
    };
    const cut = after(/[,;:—–][’”'")]*\s+/g) || after(/\s+/g) || [...new Intl.Segmenter().segment(part)].at(-1)!.index;
    pieces.push([from, from + cut]);
    from += cut;
  }
  return [...pieces, [from, end]];
}

/** Joins very short pieces to the piece after them, or to the one before at the end. */
function joinShort(text: string, ranges: TextRange[]): TextRange[] {
  const joined: TextRange[] = [];
  let pendingStart: number | undefined;
  for (const [start, end] of ranges) {
    const from = pendingStart ?? start;
    if (wordCount(text.slice(from, end)) < MIN_WORDS) {
      pendingStart = from;
    } else {
      joined.push([from, end]);
      pendingStart = undefined;
    }
  }
  if (pendingStart !== undefined) {
    const last = joined.at(-1);
    const end = ranges.at(-1)![1];
    if (last) last[1] = end;
    else joined.push([pendingStart, end]);
  }
  return joined;
}

function trim(text: string, [start, end]: TextRange): TextRange {
  while (start < end && /\s/.test(text[start]!)) start++;
  while (end > start && /\s/.test(text[end - 1]!)) end--;
  return [start, end];
}
