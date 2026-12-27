import { splitSentences } from "./epub/sentences";
import type { TappedWord } from "./page-text";
import type { Card } from "./types";

const PARTS = ["headline", "body"] as const;

/** Tells the two texts of a card apart where a passage has the ID of a sentence. */
export const cardTextId = (cardId: string, part: (typeof PARTS)[number]) => `${cardId} ${part}`;

/** The card that a word is on, and the sentence it is in there. */
export function wordOnCard(cards: Card[], { sentenceId, start }: Pick<TappedWord, "sentenceId" | "start">, lang: string) {
  for (const card of cards) {
    const part = PARTS.find((one) => cardTextId(card.id, one) === sentenceId);
    if (!part) continue;
    const text = card[part];
    const range = splitSentences(text, lang).find(([from, to]) => from <= start && start < to);
    return { card, sentence: range ? text.slice(...range) : text };
  }
}
