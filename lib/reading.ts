import type { Block, Card, Sentence, TextRange } from "./types";

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

/**
 * Cuts a long paragraph into short runs of whole sentences, so that in the
 * "both" view a translation is never far from its original.
 */
export function readingUnits(sentences: Sentence[], maxWords = 45): Sentence[][] {
  const units: Sentence[][] = [];
  let words = 0;
  for (const sentence of sentences) {
    const count = countWords(sentence.text);
    const current = units.at(-1);
    if (current && words + count <= maxWords) {
      current.push(sentence);
      words += count;
    } else {
      units.push([sentence]);
      words = count;
    }
  }
  return units;
}

export type Piece = { text: string; emphasised: boolean; marked: boolean; /** A line of a poem ends here. */ endsLine?: true };

/** Splits a sentence wherever emphasis or a marked word starts or ends, and at the ends of lines. */
export function pieces({ text, emphasis = [], breaks = [] }: Omit<Sentence, "id">, marked?: TextRange): Piece[] {
  const cuts = [0, text.length, ...emphasis.flat(), ...breaks, ...(marked ?? [])];
  const points = [...new Set(cuts)].sort((a, b) => a - b);
  const within = (at: number, [start, end]: TextRange) => start <= at && at < end;
  return points.slice(0, -1).map((start, i) => ({
    text: text.slice(start, points[i + 1]),
    emphasised: emphasis.some((range) => within(start, range)),
    marked: marked !== undefined && within(start, marked),
    ...(breaks.includes(points[i + 1]!) ? { endsLine: true as const } : {}),
  }));
}

/** The start of a chapter, up to the last sentence that a card covers. The rest is still being made. */
export function textSoFar(blocks: Block[], cards: Pick<Card, "sentenceIds">[]): Block[] {
  const made = new Set(cards.flatMap((card) => card.sentenceIds));
  const text: Block[] = [];
  for (const block of blocks) {
    if (block.type === "img") {
      text.push(block);
      continue;
    }
    const sentences = block.sentences.filter(({ id }) => made.has(id));
    if (sentences.length) text.push({ ...block, sentences });
    if (sentences.length < block.sentences.length) break;
  }
  return text;
}
