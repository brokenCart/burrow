import { type DBSchema, type IDBPDatabase, type IDBPTransaction, openDB, type StoreNames } from "idb";
import type { LanguageCode } from "./config/languages";
import { withHeading, withoutMarks, withoutMarksAround } from "./heading";
import type { Moves } from "./move-book";
import { cardSpeech } from "./spoken";
import type { Book, Card, Chapter, Translation } from "./types";
import { type Meaning, wordKey } from "./words";

export type StoredBook = {
  book: Book;
  addedAt: number;
  /** Which version of READER read it, if it is an EPUB. Books added before the file was kept have none. */
  readBy?: number;
};

/** What has been made so far for one chapter in one language. It grows batch by batch. */
export type ChapterResult = { translations: Translation[]; cards: Card[] };

/** Whole sentences that the reader kept, with a way back to them. */
export type SavedPassage = {
  bookId: string;
  sentenceIds: string[];
  lang: LanguageCode;
  text: string;
  sourceLang: LanguageCode;
  original: string;
  /** The page it came from. */
  href: string;
  savedAt: number;
};

/** A word the reader looked up, with the sentence it was in. */
export type SavedWord = {
  bookId: string;
  word: string;
  wordLang: LanguageCode;
  /** The reader's language, which the meaning is in. */
  lang: LanguageCode;
  meaning: Meaning;
  /** The language of the matching word. */
  matchLang: LanguageCode;
  sentence: string;
  /** The page it came from. */
  href: string;
  savedAt: number;
};

/** A book's title, author and chapter names in one language, by what the book has. */
export type TranslatedNames = Record<string, string>;

type ChapterKey = [bookId: string, chapterId: string, lang: LanguageCode];
type ImageKey = [bookId: string, src: string];
/** Safari refuses blobs in a private window, so the bytes are kept. Books added before this have blobs. */
type StoredFile = Blob | { bytes: ArrayBuffer; type: string };
type NamesKey = [bookId: string, lang: LanguageCode];
type MeaningKey = [bookId: string, sentenceId: string, lang: LanguageCode, word: string];
/** A recording, and when each of its words starts. No times means they could not be found. */
export type StoredClip = { audio: Blob; starts: number[] };
type AudioKey = [lang: LanguageCode, text: string];
type SavedKey = [bookId: string, lang: LanguageCode, ...sentenceIds: string[]];
type WordKey = [bookId: string, lang: LanguageCode, wordLang: LanguageCode, word: string];

interface BurrowDB extends DBSchema {
  books: { key: string; value: StoredBook };
  images: { key: ImageKey; value: StoredFile };
  chapters: { key: ChapterKey; value: ChapterResult };
  meanings: { key: MeaningKey; value: Meaning };
  audio: { key: AudioKey; value: StoredClip };
  saved: { key: SavedKey; value: SavedPassage };
  words: { key: WordKey; value: SavedWord };
  names: { key: NamesKey; value: TranslatedNames };
}

let connection: Promise<IDBPDatabase<BurrowDB>> | undefined;

function db() {
  connection ??= openDB<BurrowDB>("burrow", 6, {
    // Version 3 was only used in development, and is the same as 2.
    upgrade(database, oldVersion, _, tx) {
      if (oldVersion < 5) database.createObjectStore("names");
      if (oldVersion < 4) database.createObjectStore("words");
      if (oldVersion < 2) database.createObjectStore("saved");
      if (oldVersion >= 1) {
        // Anything that can't be tidied stays as it was.
        if (oldVersion < 6) tidyHeadings(tx).catch(() => {});
        return;
      }
      database.createObjectStore("books");
      database.createObjectStore("images");
      database.createObjectStore("chapters");
      database.createObjectStore("meanings");
      database.createObjectStore("audio");
    },
    // Lets a newer version of the app, open in another tab, upgrade the database.
    blocking: () => void closeDb(),
    terminated: () => (connection = undefined),
  }).catch((error: unknown) => {
    connection = undefined; // so that the next call tries again
    throw error;
  });
  return connection;
}

/** Books added before version 6 can have asterisks around the line a chapter opens with, and so can what was made from it. */
async function tidyHeadings(tx: IDBPTransaction<BurrowDB, StoreNames<BurrowDB>[], "versionchange">) {
  const books = tx.objectStore("books");
  const results = tx.objectStore("chapters");
  for (const stored of await books.getAll()) {
    const { book } = stored;
    const chapters = book.chapters.map(withHeading);
    const changed = chapters.filter((chapter, i) => chapter !== book.chapters[i]);
    const tidied = new Set(changed.map(({ id }) => id));
    const headings = new Set(
      changed.flatMap(({ blocks }) => blocks.find((block) => block.type === "p")!.sentences.map(({ id }) => id)),
    );
    if (!tidied.size) continue;
    await books.put({ ...stored, book: { ...book, chapters } }, book.id);

    const all = IDBKeyRange.bound([book.id], [book.id, []]);
    for (const key of await results.getAllKeys(all)) {
      const result = tidied.has(key[1]) && (await results.get(key));
      if (!result) continue;
      const translations = result.translations.map((item) => ({
        ...item,
        text: headings.has(item.sentenceId) ? withoutMarksAround(item.text) : withoutMarks(item.text),
      }));
      const cards = result.cards.map((card) => ({ ...card, headline: withoutMarks(card.headline), body: withoutMarks(card.body) }));
      await results.put({ translations, cards }, key);
    }
    const saved = tx.objectStore("saved");
    for (const key of await saved.getAllKeys(all)) {
      const item = (await saved.get(key))!;
      await saved.put({ ...item, text: withoutMarks(item.text), original: withoutMarks(item.original) }, key);
    }
    const words = tx.objectStore("words");
    for (const key of await words.getAllKeys(all)) {
      const item = (await words.get(key))!;
      await words.put({ ...item, sentence: withoutMarks(item.sentence) }, key);
    }
  }
}

export async function closeDb() {
  const open = connection;
  connection = undefined;
  (await open)?.close();
}

const toStored = async (blob: Blob): Promise<StoredFile> => ({ bytes: await blob.arrayBuffer(), type: blob.type });
/** To be done before a transaction starts, which would end while it waits for the bytes. */
const allToStored = (images: Map<string, Blob>) =>
  Promise.all([...images].map(async ([src, blob]) => [src, await toStored(blob)] as const));

/** Saves a book and its images together, or not at all. */
export async function saveBook(book: Book, images: Map<string, Blob>, readBy?: number) {
  const files = await allToStored(images);
  const tx = (await db()).transaction(["books", "images"], "readwrite");
  await Promise.all([
    tx.objectStore("books").put({ book, addedAt: Date.now(), ...(readBy ? { readBy } : {}) }, book.id),
    ...files.map(([src, kept]) => tx.objectStore("images").put(kept, [book.id, src])),
    tx.done,
  ]);
}

/** Notes which reader a book is as good as, and keeps its file for the next one. Without either, only the reader of the book can add the file. */
export async function keepFile(bookId: string, readBy?: number, file?: Blob) {
  const kept = file && (await toStored(file));
  const tx = (await db()).transaction(["books", "images"], "readwrite");
  const stored = await tx.objectStore("books").get(bookId);
  if (stored) {
    await tx.objectStore("books").put({ ...stored, readBy }, bookId);
    if (kept) await tx.objectStore("images").put(kept, [bookId, EPUB_FILE]);
  }
  await tx.done;
}

/**
 * Puts a new copy of a book in the place of the one that is here, and moves everything that was made
 * for that to where it is in the new one, all together or not at all. Saved sentences and words are
 * the reader's own, so they are kept even if the book has lost their place.
 */
export async function replaceBook(old: Book, book: Book, images: Map<string, Blob>, moves: Moves, readBy?: number) {
  const files = await allToStored(images);
  const tx = (await db()).transaction(["books", "images", "chapters", "meanings", "saved", "words"], "readwrite");
  const all = IDBKeyRange.bound([book.id], [book.id, []]);
  const [books, pictures, chapters, meanings, saved, words] = [
    tx.objectStore("books"), tx.objectStore("images"), tx.objectStore("chapters"),
    tx.objectStore("meanings"), tx.objectStore("saved"), tx.objectStore("words"),
  ];
  const stored = await books.get(book.id);
  // Another tab may have done it already, and nothing can be moved twice.
  if (!stored || JSON.stringify(stored.book) !== JSON.stringify(old)) throw new Error("The book has changed.");
  await books.put({ book, addedAt: stored.addedAt, ...(readBy ? { readBy } : {}) }, book.id);
  await pictures.delete(all);
  for (const [src, kept] of files) await pictures.put(kept, [book.id, src]);

  const results = new Map<string, { key: ChapterKey; value: ChapterResult }>();
  for (const key of await chapters.getAllKeys(all)) {
    for (const [chapterId, made] of moves.result((await chapters.get(key))!)) {
      const place = `${chapterId} ${key[2]}`;
      const { translations = [], cards = [] } = results.get(place)?.value ?? {};
      results.set(place, {
        key: [book.id, chapterId, key[2]],
        value: { translations: [...translations, ...made.translations], cards: [...cards, ...made.cards] },
      });
    }
  }
  await chapters.delete(all);
  for (const { key, value } of results.values()) await chapters.put(value, key);

  const kept: { key: MeaningKey; value: Meaning }[] = [];
  for (const key of await meanings.getAllKeys(all)) {
    const sentenceId = moves.sentence(key[1]);
    if (sentenceId) kept.push({ key: [key[0], sentenceId, key[2], key[3]], value: (await meanings.get(key))! });
  }
  await meanings.delete(all);
  for (const { key, value } of kept) await meanings.put(value, key);

  const passages = await saved.getAll(all);
  await saved.delete(all);
  for (const item of passages) {
    const ids = item.sentenceIds.map(moves.sentence);
    const moved = { ...item, sentenceIds: ids.every((id) => id !== undefined) ? ids : item.sentenceIds, href: moves.address(item.href) };
    await saved.put(moved, savedKey(moved));
  }
  for (const key of await words.getAllKeys(all)) {
    const item = (await words.get(key))!;
    await words.put({ ...item, href: moves.address(item.href) }, key);
  }
  await tx.done;
}

/** Removes a book and everything made for it. */
export async function deleteBook(id: string) {
  const stores = ["images", "chapters", "meanings", "saved", "words", "names"] as const;
  const tx = (await db()).transaction(["books", "audio", ...stores], "readwrite");
  // Every key in these stores is a list that starts with the book's ID, and lists sort after text.
  const all = IDBKeyRange.bound([id], [id, []]);
  const [stored, places, results, clips] = await Promise.all([
    tx.objectStore("books").get(id),
    tx.objectStore("chapters").getAllKeys(all),
    tx.objectStore("chapters").getAll(all),
    tx.objectStore("audio").getAllKeys(),
  ]);
  const isFromBook = recordingsOf(stored?.book, places, results);
  await Promise.all([
    tx.objectStore("books").delete(id),
    ...stores.map((name) => tx.objectStore(name).delete(all)),
    ...clips.filter(isFromBook).map((key) => tx.objectStore("audio").delete(key)),
    tx.done,
  ]);
}

/** Recordings are kept by their text alone, so a book's are the ones that read out its cards or its passages. */
function recordingsOf(book: Book | undefined, places: ChapterKey[], results: ChapterResult[]) {
  const cards = new Set<string>();
  /** By language. A selection can run across sentences, which are joined as they are when it is read aloud. */
  const passages = new Map<string, string[]>();
  const add = (lang: string, sentences: string[]) => passages.set(lang, [...(passages.get(lang) ?? []), sentences.join(" ")]);

  for (const { blocks } of book?.chapters ?? []) {
    add(book!.sourceLang, blocks.flatMap((block) => (block.type === "p" ? block.sentences.map(({ text }) => text) : [])));
  }
  results.forEach(({ translations, cards: made }, index) => {
    const lang = places[index]![2];
    add(lang, translations.map(({ text }) => text));
    for (const card of made) cards.add(`${lang} ${cardSpeech(card)}`);
  });
  return ([lang, text]: AudioKey) =>
    cards.has(`${lang} ${text}`) || !!passages.get(lang)?.some((passage) => passage.includes(text));
}

/** Where the file of a book is kept among its pictures, so that it is removed with them. */
export const PDF_FILE = "book.pdf";
export const EPUB_FILE = "book.epub";

/** Puts a chapter of a saved book in place of the one with the same ID, and returns the book. */
export async function saveChapter(bookId: string, chapter: Chapter): Promise<Book> {
  const tx = (await db()).transaction("books", "readwrite");
  const stored = await tx.store.get(bookId);
  if (!stored) throw new Error("The book is no longer on this device.");
  const book = { ...stored.book, chapters: stored.book.chapters.map((old) => (old.id === chapter.id ? chapter : old)) };
  await tx.store.put({ ...stored, book }, bookId);
  await tx.done;
  return book;
}

export const getBook = async (id: string) => (await db()).get("books", id);

/** Newest first. */
export async function listBooks(): Promise<StoredBook[]> {
  const books = await (await db()).getAll("books");
  return books.sort((a, b) => b.addedAt - a.addedAt);
}

export async function getImage(...key: ImageKey): Promise<Blob | undefined> {
  const kept = await (await db()).get("images", key);
  return !kept || kept instanceof Blob ? kept : new Blob([kept.bytes], { type: kept.type });
}

export const getChapter = async (...key: ChapterKey) => (await db()).get("chapters", key);

/**
 * Adds a batch to what is already saved for a chapter. Something saved earlier
 * wins, so a repeated request never changes text the reader has already seen.
 */
export async function addToChapter(key: ChapterKey, batch: Partial<ChapterResult>) {
  const tx = (await db()).transaction("chapters", "readwrite");
  const saved = (await tx.store.get(key)) ?? { translations: [], cards: [] };
  const result: ChapterResult = {
    translations: merge(saved.translations, batch.translations, (t) => t.sentenceId),
    cards: merge(saved.cards, batch.cards, (c) => c.id),
  };
  await tx.store.put(result, key);
  await tx.done;
  return result;
}

function merge<T>(saved: T[], added: T[] = [], idOf: (item: T) => string): T[] {
  const ids = new Set(saved.map(idOf));
  return [...saved, ...added.filter((item) => !ids.has(idOf(item)))];
}

export const getNames = async (...key: NamesKey) => (await db()).get("names", key);

/** Adds translated names to the ones already kept, and returns them all. */
export async function addNames(bookId: string, lang: LanguageCode, names: TranslatedNames) {
  const tx = (await db()).transaction("names", "readwrite");
  const all = { ...names, ...(await tx.store.get([bookId, lang])) };
  await tx.store.put(all, [bookId, lang]);
  await tx.done;
  return all;
}

export const getMeaning = async (...key: MeaningKey) => (await db()).get("meanings", key);
export const saveMeaning = async (key: MeaningKey, meaning: Meaning) =>
  (await db()).put("meanings", meaning, key);

export const getAudio = async (...key: AudioKey) => (await db()).get("audio", key);
export const saveAudio = async (key: AudioKey, clip: StoredClip) => (await db()).put("audio", clip, key);

type NewPassage = Omit<SavedPassage, "savedAt">;
const savedKey = (item: NewPassage): SavedKey => [item.bookId, item.lang, ...item.sentenceIds];

/** Saving the same sentences again only moves them to the top. */
export const savePassage = async (item: NewPassage, savedAt = Date.now()) =>
  (await db()).put("saved", { ...item, savedAt }, savedKey(item));
export const deletePassage = async (item: NewPassage) => (await db()).delete("saved", savedKey(item));

/** Newest first. */
export async function listPassages(): Promise<SavedPassage[]> {
  const items = await (await db()).getAll("saved");
  return items.sort((a, b) => b.savedAt - a.savedAt);
}

type NewWord = Omit<SavedWord, "savedAt">;
const wordPlace = ({ bookId, lang, wordLang, word }: NewWord): WordKey => [bookId, lang, wordLang, wordKey(word)];

/** A word that is looked up again moves to the top, with the sentence it was in this time. */
export const saveWord = async (item: NewWord, savedAt = Date.now()) =>
  (await db()).put("words", { ...item, savedAt }, wordPlace(item));
export const deleteWord = async (item: NewWord) => (await db()).delete("words", wordPlace(item));

/** Newest first. */
export async function listWords(): Promise<SavedWord[]> {
  const items = await (await db()).getAll("words");
  return items.sort((a, b) => b.savedAt - a.savedAt);
}
