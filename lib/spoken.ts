import type { Card, TextRange } from "./types";

/** A word as speech-to-text heard it. Times are in seconds, and missing if it could not be timed. */
export type HeardWord = { text: string; start?: number | null; end?: number | null };

/** The longest text that can be read aloud at once, in characters. */
export const MAX_SPOKEN = 600;

/** What is read aloud for a card. Hardly any card is too long for that, and one that is stops after a whole word. */
export function cardSpeech({ headline, body }: Pick<Card, "headline" | "body">): string {
  const text = `${headline}\n${body}`;
  return text.length <= MAX_SPOKEN ? text : text.slice(0, MAX_SPOKEN + 1).replace(/\s+\S*$/, "").slice(0, MAX_SPOKEN);
}

/** Where each spoken word sits in a text, without the punctuation around it. */
export const spokenWords = (text: string): TextRange[] =>
  [...text.matchAll(/[\p{L}\p{N}](?:\S*[\p{L}\p{M}\p{N}])?/gu)].map((m) => [m.index, m.index + m[0].length]);

const letters = (text: string) => [...text.normalize("NFD").toLowerCase()].filter((c) => /[\p{L}\p{M}\p{N}]/u.test(c));

/**
 * When each word of a text starts, in seconds. Speech-to-text may spell or split
 * words differently, so the two are matched letter by letter, and a word without
 * a match is placed between its neighbours.
 */
export function wordStarts(text: string, heard: HeardWord[], duration: number): number[] {
  const words = spokenWords(text).map(([start, end]) => letters(text.slice(start, end)));
  const ours = words.flatMap((word, index) => word.map((letter, at) => ({ letter, index, at })));
  const theirs = heard.flatMap(({ text: word, start, end }) =>
    letters(word).map((letter, at, all) => ({
      letter,
      at,
      start: start ?? undefined,
      time: start == null || end == null ? undefined : start + ((end - start) * at) / all.length,
    })),
  );

  // The longest run of letters that both have in the same order.
  const best = Array.from({ length: ours.length + 1 }, () => new Uint16Array(theirs.length + 1));
  for (let i = ours.length - 1; i >= 0; i--) {
    for (let j = theirs.length - 1; j >= 0; j--) {
      best[i]![j] =
        ours[i]!.letter === theirs[j]!.letter
          ? best[i + 1]![j + 1]! + 1
          : Math.max(best[i + 1]![j]!, best[i]![j + 1]!);
    }
  }
  const starts: (number | undefined)[] = words.map(() => undefined);
  for (let i = 0, j = 0; i < ours.length && j < theirs.length; ) {
    const { letter, index, at } = ours[i]!;
    if (letter === theirs[j]!.letter) {
      // A match late in a word says little about where the word starts.
      if (at <= words[index]!.length / 2) {
        // Just as far into both words, so they start together and only the first letters differ.
        starts[index] ??= theirs[j]!.at === at ? theirs[j]!.start : theirs[j]!.time;
      }
      i++;
      j++;
    } else if (best[i + 1]![j]! >= best[i]![j + 1]!) i++;
    else j++;
  }

  const rounded = (seconds: number) => Math.round(seconds * 100) / 100;
  // Two words can be heard at the same moment. The second is then placed like one without a match.
  let latest = -1;
  for (const [i, start] of starts.entries()) {
    if (start === undefined) continue;
    if (rounded(start) <= latest) starts[i] = undefined;
    else latest = rounded(start);
  }

  let before = -1;
  return starts.map((start, i) => {
    if (start === undefined) {
      const after = starts.findIndex((time, k) => k > i && time !== undefined);
      const from = before < 0 ? 0 : starts[before]!;
      const to = after < 0 ? duration : starts[after]!;
      const gap = (after < 0 ? starts.length : after) - before;
      start = from + ((to - from) * (i - before)) / gap;
    } else {
      before = i;
    }
    return rounded(start);
  });
}

/** The word being spoken at a moment, or -1 before the first one. */
export const wordAtTime = (starts: number[], time: number) => starts.findLastIndex((start) => start <= time);
