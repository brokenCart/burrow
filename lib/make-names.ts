import { namesOfChapters } from "./chapter-names";
import type { LanguageCode } from "./config/languages";
import { addNames, getNames, type TranslatedNames } from "./db";
import { ask } from "./live";
import type { Book } from "./types";

/** What the server accepts at once, and what fits in one of Sarvam's answers. */
const BATCH = { names: 40, characters: 1200 };
const LONGEST = 300;

/**
 * The chapter names that still have no translation, starting with the chapter the reader is at.
 * The name of a part comes before its chapters, and is only listed once.
 */
export function namesLeft(book: Book, known: TranslatedNames, first = 0): string[] {
  const names = namesOfChapters(book.chapters);
  const inOrder = [...names.slice(first), ...names.slice(0, first)].flatMap(({ part = "", title }) => [part, title]);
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
  const { names: translated } = await ask<{ names: (string | null)[] }>("names", {
    bookTitle: book.title.slice(0, 300),
    sourceLang: book.sourceLang,
    lang,
    names,
  });
  // One that is missing is asked for again with the next ones. The server never leaves out all of them.
  const made = names.flatMap((name, i) => (translated[i] ? [[name, translated[i]] as const] : []));
  return addNames(book.id, lang, Object.fromEntries(made));
}
