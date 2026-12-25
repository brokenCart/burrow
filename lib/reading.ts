import type { Card, Sentence } from "./types";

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

/** Splits a sentence into plain and emphasised pieces. */
export function emphasisPieces({ text, emphasis = [] }: Sentence): { text: string; emphasised: boolean }[] {
  const pieces: { text: string; emphasised: boolean }[] = [];
  let at = 0;
  for (const [start, end] of emphasis) {
    pieces.push({ text: text.slice(at, start), emphasised: false }, { text: text.slice(start, end), emphasised: true });
    at = end;
  }
  pieces.push({ text: text.slice(at), emphasised: false });
  return pieces.filter((piece) => piece.text !== "");
}

/** "c1-p4-s2" belongs to paragraph "c1-p4". */
export const paragraphOf = (sentenceId: string) => sentenceId.replace(/-s\d+$/, "");

/** Where a card's passage starts. */
export const passageStart = (card: Card) => paragraphOf(card.sentenceIds[0]!);

/** The card whose passage includes a paragraph. */
export const cardOfParagraph = (cards: Card[], paragraphId: string) =>
  cards.find((card) => card.sentenceIds.some((id) => paragraphOf(id) === paragraphId));
