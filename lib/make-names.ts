import { namesOfChapters } from "./chapter-names";
import type { LanguageCode } from "./config/languages";
import { addNames, getNames, type TranslatedNames } from "./db";
import { ask, LiveError } from "./live";
import type { Book } from "./types";

/** What the server accepts at once, and what fits in one of Sarvam's answers. */
const BATCH = { names: 40, characters: 1200 };
const LONGEST = 300;

/** The chapter to start with, or "book" for only the title and the author. */
export type From = number | "book";

/**
 * The names that still have no translation: the title and author, then the chapters from the
 * one the reader is at. The name of a part comes before its chapters, and is only listed once.
 */
export function namesLeft(book: Book, known: TranslatedNames, from: From = 0): string[] {
  const names = from === "book" ? [] : namesOfChapters(book.chapters);
  const start = Number(from) || 0;
  const inOrder = [...names.slice(start), ...names.slice(0, start)].flatMap(({ part = "", title }) => [part, title]);
  return [...new Set([book.title, book.author ?? "", ...inOrder])].filter((title) => /\p{L}/u.test(title) && title.length <= LONGEST && !Object.hasOwn(known, title));
}

function nextBatch(names: string[]): string[] {
  let characters = 0;
  const end = names.findIndex((name, i) => i === BATCH.names || ((characters += name.length) > BATCH.characters && i > 0));
  return end < 0 ? names : names.slice(0, end);
}

const running = new Map<string, Promise<TranslatedNames>>();
/** Set when nothing more can be translated until the page is loaded again, as it is after signing in. */
let stopped: LiveError | undefined;

/** Translates the next names of a book and keeps them. Returns all there are so far. */
export function translateNext(book: Book, lang: LanguageCode, from: From = 0): Promise<TranslatedNames> {
  const key = `${book.id} ${lang}`;
  // Two screens asking for the same names must not pay for them twice.
  const already = running.get(key);
  if (already) return already;
  const work = translatePart(book, lang, from).finally(() => running.delete(key));
  running.set(key, work);
  return work;
}

async function translatePart(book: Book, lang: LanguageCode, from: From): Promise<TranslatedNames> {
  const known = (await getNames(book.id, lang)) ?? {};
  const names = nextBatch(namesLeft(book, known, from));
  if (!names.length) return known;
  if (stopped) throw stopped;
  const { names: translated } = await ask<{ names: (string | null)[] }>("names", {
    bookTitle: book.title.slice(0, 300),
    author: book.author?.slice(0, 300),
    sourceLang: book.sourceLang,
    lang,
    // The answer has one line for each.
    names: names.map((name) => name.replace(/\s+/g, " ")),
  }).catch((error: unknown) => {
    // The library asks for every book, and each would be refused in the same way.
    if (error instanceof LiveError && ["signIn", "readerLimit", "siteLimit", "credits"].includes(error.why.problem)) stopped = error;
    throw error;
  });
  // One that is missing is asked for again with the next ones. The server never leaves out all of them.
  const made = names.flatMap((name, i) => (translated[i] ? [[name, translated[i]] as const] : []));
  return addNames(book.id, lang, Object.fromEntries(made));
}
