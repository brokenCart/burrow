import { ALICE, aliceText } from "./alice-book";
import type { LanguageCode } from "./config/languages";
import { getBook, getChapter } from "./db";
import { decoded } from "./decoded";
import { cardsToRead } from "./make-chapter";
import type { Book, Card, Chapter } from "./types";

/** Someone who was here this morning still knows where they were. */
export const AWAY_MS = 12 * 60 * 60 * 1000;
const MOST = 3;

/** The chapter and the sentence that a kept place leads to, whichever page of the book it is on. */
export function placeIn(place: string): { chapterId: string; sentenceId?: string } | undefined {
  const [path = "", hash = ""] = place.split("#");
  const parts = path.split("?")[0]!.split("/").filter(Boolean);
  const [chapterId, cardId] = parts[0] === "book" ? parts.slice(2) : parts.slice(1);
  if (!chapterId) return undefined;
  const at = decoded(hash) || (cardId !== "read" && cardId) || "";
  // A card is named after its first sentence.
  return { chapterId, sentenceId: at.replace(/-card$/, "") || undefined };
}

/** Where a sentence is in its chapter, for comparing: "c1-p4-s2" is the second one of the fourth paragraph. */
const orderOf = (sentenceId: string) => {
  const [, paragraph, sentence] = sentenceId.match(/-p(\d+)-s(\d+)/) ?? [];
  return Number(paragraph) * 10_000 + Number(sentence);
};

/**
 * The card for a place that was kept as a card or a sentence. In another language the cards can
 * be cut differently, so it can be the one that covers the sentence. If that isn't made yet, it is
 * the last one before it.
 */
export function cardAt(cards: Card[], place: string): Card | undefined {
  const sentenceId = place.replace(/-card$/, "");
  return (
    cards.find(({ id, sentenceIds }) => id === place || sentenceIds.includes(sentenceId)) ??
    cards.findLast(({ id }) => orderOf(id) <= orderOf(sentenceId))
  );
}

/** The cards just before a sentence, in the order of the story. */
export function cardsBefore(cards: Card[], sentenceId: string | undefined): Card[] {
  const at = cards.findIndex(({ sentenceIds }) => sentenceId !== undefined && sentenceIds.includes(sentenceId));
  return at < 0 ? [] : cards.slice(Math.max(0, at - MOST), at);
}

/** Alice's cards ship with the app. Any other book's are on this device, if they were made in this language. */
async function cardsOf(book: Book, chapter: Chapter, lang: LanguageCode): Promise<Card[]> {
  if (book.id !== ALICE.id) return cardsToRead(chapter, (await getChapter(book.id, chapter.id, lang))?.cards ?? []);
  const response = await fetch(aliceText(chapter.id, lang));
  return response.ok ? ((await response.json()) as { cards: Card[] }).cards : [];
}

/** What happened just before the reader's place, from the cards that are already made. Nothing is sent anywhere. */
export async function storySoFar(bookId: string, place: string, lang: LanguageCode): Promise<Card[]> {
  const book = bookId === ALICE.id ? ALICE : (await getBook(bookId))?.book;
  const at = placeIn(place);
  const index = book?.chapters.findIndex(({ id }) => id === at?.chapterId) ?? -1;
  if (!book || index < 0) return [];
  const cards = await cardsOf(book, book.chapters[index]!, lang);
  const first = cards[0]?.sentenceIds[0] ?? firstSentence(book.chapters[index]!);
  if (at!.sentenceId && at!.sentenceId !== first) return cardsBefore(cards, at!.sentenceId);
  // At the start of a chapter, the story so far is the end of the one before.
  return index ? (await cardsOf(book, book.chapters[index - 1]!, lang)).slice(-MOST) : [];
}

const firstSentence = ({ blocks }: Chapter) => blocks.find((block) => block.type === "p")?.sentences[0]?.id;
