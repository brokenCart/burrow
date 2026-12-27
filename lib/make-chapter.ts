import type { LanguageCode } from "./config/languages";
import { addToChapter, type ChapterResult, getChapter } from "./db";
import { ask, LiveError, type Problem } from "./live";
import type { Book, Card, Chapter, Sentence, Translation } from "./types";

/** A section gives about two cards, so the first ones appear quickly. */
const SECTION = { sentences: 20, most: 30 };
/** Sarvam's answers have a length limit, so long sentences go in smaller batches. */
const BATCH = { sentences: 12, characters: 2000 };

export const sentencesOf = (chapter: Pick<Chapter, "blocks">) =>
  chapter.blocks.flatMap((block) => (block.type === "p" ? block.sentences : []));

/** Cuts a chapter into parts that are prepared one at a time, at the end of a paragraph if one is near. */
export function sectionsOf(chapter: Chapter): Sentence[][] {
  const sections: Sentence[][] = [];
  for (const block of chapter.blocks) {
    if (block.type !== "p") continue;
    if (!sections.length || sections.at(-1)!.length >= SECTION.sentences) sections.push([]);
    for (const sentence of block.sentences) {
      if (sections.at(-1)!.length >= SECTION.most) sections.push([]);
      sections.at(-1)!.push(sentence);
    }
  }
  // A last part of a few sentences would make a thin card.
  const last = sections.at(-1);
  if (sections.length > 1 && last!.length < 5) sections.at(-2)!.push(...sections.pop()!);
  return sections;
}

export function batchesOf(sentences: Sentence[]): Sentence[][] {
  const batches: Sentence[][] = [];
  let characters = 0;
  for (const sentence of sentences) {
    const last = batches.at(-1);
    if (!last || last.length >= BATCH.sentences || characters + sentence.text.length > BATCH.characters) {
      batches.push([sentence]);
      characters = 0;
    } else {
      last.push(sentence);
    }
    characters += sentence.text.length;
  }
  return batches;
}

/** The first sentences in a row that have no card yet. */
function withoutCards(section: Sentence[], cards: Card[]): Sentence[] {
  const covered = new Set(cards.flatMap((card) => card.sentenceIds));
  const start = section.findIndex(({ id }) => !covered.has(id));
  if (start < 0) return [];
  const length = section.slice(start).findIndex(({ id }) => covered.has(id));
  return section.slice(start, length < 0 ? undefined : start + length);
}

const isMade = (section: Sentence[], cards: Card[]) => withoutCards(section, cards).length === 0;

export const isComplete = (chapter: Chapter, { cards }: ChapterResult) =>
  sectionsOf(chapter).every((section) => isMade(section, cards));

/**
 * The cards in story order, up to the first one that is missing. When one card of a part
 * fails, those after it are kept but wait, so that nobody skips a scene without knowing.
 */
export function cardsToRead(chapter: Chapter, cards: Card[]): Card[] {
  const starting = new Map(cards.map((card) => [card.sentenceIds[0], card]));
  const sentences = sentencesOf(chapter);
  const ready: Card[] = [];
  for (let at = 0; at < sentences.length; at += ready.at(-1)!.sentenceIds.length) {
    const card = starting.get(sentences[at]!.id);
    if (!card) break;
    ready.push(card);
  }
  return ready;
}

/**
 * Where the chapter goes on in the author's words, which are on this device whatever else fails:
 * at the first sentence that these cards don't cover, or at the top if there are none.
 */
export function originalAddress(feed: string, book: Book, chapter: Chapter, cards: Card[], lang: LanguageCode) {
  const covered = new Set(cards.flatMap((card) => card.sentenceIds));
  const next = cards.length > 0 && sentencesOf(chapter).find(({ id }) => !covered.has(id));
  return `${feed}/read${lang === book.sourceLang ? "" : `?in=${book.sourceLang}`}${next ? `#${next.id}` : ""}`;
}

/** How much of a chapter can be read already. "partly" once there is a card to open. */
export type Progress = "none" | "partly" | "ready";

export const progressOf = (chapter: Chapter, result?: ChapterResult): Progress =>
  !result || !cardsToRead(chapter, result.cards).length ? "none" : isComplete(chapter, result) ? "ready" : "partly";

const nothing: ChapterResult = { translations: [], cards: [] };
const running = new Map<string, Promise<ChapterResult>>();

/**
 * Prepares the next part of a chapter: its translation, then its cards. Everything
 * is saved as it arrives, so a part that fails halfway goes on from there.
 */
export function makeNext(book: Book, chapter: Chapter, lang: LanguageCode): Promise<ChapterResult> {
  const key = `${book.id} ${chapter.id} ${lang}`;
  // Two screens asking for the same part must not pay for it twice.
  const already = running.get(key);
  if (already) return already;
  const work = makePart(book, chapter, lang).finally(() => running.delete(key));
  running.set(key, work);
  return work;
}

async function makePart(book: Book, chapter: Chapter, lang: LanguageCode): Promise<ChapterResult> {
  const place = [book.id, chapter.id, lang] as [string, string, LanguageCode];
  let saved = (await getChapter(...place)) ?? nothing;
  const section = sectionsOf(chapter).find((part) => !isMade(part, saved.cards));
  if (!section) return saved;

  const all = sentencesOf(chapter);
  const shared = { bookId: book.id, chapterId: chapter.id, bookTitle: book.title.slice(0, 300), lang };
  const translated = () => new Map(saved.translations.map((item) => [item.sentenceId, item.text]));

  for (const batch of batchesOf(section.filter(({ id }) => !translated().has(id)))) {
    let translations: Translation[];
    if (book.sourceLang === lang) {
      translations = batch.map(({ id, text }) => ({ sentenceId: id, lang, text }));
    } else {
      const done = translated();
      const start = all.indexOf(batch[0]!);
      const end = all.indexOf(batch.at(-1)!) + 1;
      ({ translations } = await ask<{ translations: Translation[] }>("translate", {
        ...shared,
        sentences: batch.map(({ id, text }) => ({ id, text })),
        before: all.slice(Math.max(0, start - 4), start).map(({ id, text }) => ({ text, translation: done.get(id) })),
        after: all.slice(end, end + 2).map(({ text }) => text),
      }));
    }
    saved = await addToChapter(place, { translations });
  }

  const done = translated();
  // Only what is missing, so that cards made before a failure are not paid for again.
  for (let missing; (missing = withoutCards(section, saved.cards)).length > 0; ) {
    const { cards, why } = await ask<{ cards: Card[]; why?: Problem }>("cards", {
      ...shared,
      chapterTitle: chapter.title.slice(0, 300),
      sentences: missing.map(({ id, text }) => ({ id, text })),
      translations: missing.map(({ id }) => ({ sentenceId: id, text: done.get(id) })),
    });
    const before = saved.cards.length;
    saved = await addToChapter(place, { cards });
    if (why) throw new LiveError(why);
    // An answer that adds nothing would go on for ever.
    if (saved.cards.length === before) throw new LiveError({ problem: "sarvam" });
  }
  return saved;
}
