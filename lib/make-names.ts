import { chapterNames } from "./chapter-names";
import type { LanguageCode } from "./config/languages";
import { addNames, getNames, type TranslatedNames } from "./db";
import { ask } from "./live";
import type { Book } from "./types";

/** What the server accepts at once, and what fits in one of Sarvam's answers. */
const BATCH = { names: 40, characters: 1200 };
const LONGEST = 300;

/**
 * The chapter names that still have no translation, starting with the chapter the reader is at.
 * A name that several chapters share, such as the name of a part, is only listed once.
 */
export function namesLeft(book: Book, known: TranslatedNames, first = 0): string[] {
  const titles = chapterNames(book.chapters.map(({ title }) => title)).map(({ title }) => title);
  const inOrder = [...titles.slice(first), ...titles.slice(0, first)];
  return [...new Set(inOrder)].filter((title) => /\p{L}/u.test(title) && title.length <= LONGEST && !Object.hasOwn(known, title));
}

function nextBatch(names: string[]): string[] {
  let characters = 0;
  const end = names.findIndex((name, i) => i === BATCH.names || ((characters += name.length) > BATCH.characters && i > 0));
  return end < 0 ? names : names.slice(0, end);
}

const running = new Map<string, Promise<TranslatedNames>>();

/** Translates the next chapter names of a book and keeps them. Returns all there are so far. */
export function translateNext(book: Book, lang: LanguageCode, first = 0): Promise<TranslatedNames> {
  const key = `${book.id} ${lang}`;
  // Two screens asking for the same names must not pay for them twice.
  const already = running.get(key);
  if (already) return already;
  const work = translatePart(book, lang, first).finally(() => running.delete(key));
  running.set(key, work);
  return work;
}

async function translatePart(book: Book, lang: LanguageCode, first: number): Promise<TranslatedNames> {
  const known = (await getNames(book.id, lang)) ?? {};
  const names = nextBatch(namesLeft(book, known, first));
  if (!names.length) return known;
  const { names: translated } = await ask<{ names: string[] }>("names", {
    bookTitle: book.title.slice(0, 300),
    sourceLang: book.sourceLang,
    lang,
    names,
  });
  return addNames(book.id, lang, Object.fromEntries(names.map((name, i) => [name, translated[i]!])));
}
