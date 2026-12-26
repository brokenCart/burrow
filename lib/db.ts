import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { LanguageCode } from "./config/languages";
import { cardSpeech } from "./spoken";
import type { Book, Card, Translation } from "./types";
import { type Meaning, wordKey } from "./words";

export type StoredBook = { book: Book; addedAt: number };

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
type NamesKey = [bookId: string, lang: LanguageCode];
type MeaningKey = [bookId: string, sentenceId: string, lang: LanguageCode, word: string];
/** A recording, and when each of its words starts. No times means they could not be found. */
export type StoredClip = { audio: Blob; starts: number[] };
type AudioKey = [lang: LanguageCode, text: string];
type SavedKey = [bookId: string, lang: LanguageCode, ...sentenceIds: string[]];
type WordKey = [bookId: string, lang: LanguageCode, wordLang: LanguageCode, word: string];

interface BurrowDB extends DBSchema {
  books: { key: string; value: StoredBook };
  images: { key: ImageKey; value: Blob };
  chapters: { key: ChapterKey; value: ChapterResult };
  meanings: { key: MeaningKey; value: Meaning };
  audio: { key: AudioKey; value: StoredClip };
  saved: { key: SavedKey; value: SavedPassage };
  words: { key: WordKey; value: SavedWord };
  names: { key: NamesKey; value: TranslatedNames };
}

let connection: Promise<IDBPDatabase<BurrowDB>> | undefined;

function db() {
  connection ??= openDB<BurrowDB>("burrow", 5, {
    // Version 3 was only used in development, and is the same as 2.
    upgrade(database, oldVersion) {
      if (oldVersion < 5) database.createObjectStore("names");
      if (oldVersion < 4) database.createObjectStore("words");
      if (oldVersion < 2) database.createObjectStore("saved");
      if (oldVersion >= 1) return;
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

export async function closeDb() {
  const open = connection;
  connection = undefined;
  (await open)?.close();
}

/** Saves a book and its images together, or not at all. */
export async function saveBook(book: Book, images: Map<string, Blob>) {
  const tx = (await db()).transaction(["books", "images"], "readwrite");
  await Promise.all([
    tx.objectStore("books").put({ book, addedAt: Date.now() }, book.id),
    ...[...images].map(([src, blob]) => tx.objectStore("images").put(blob, [book.id, src])),
    tx.done,
  ]);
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

export const getBook = async (id: string) => (await db()).get("books", id);

/** Newest first. */
export async function listBooks(): Promise<StoredBook[]> {
  const books = await (await db()).getAll("books");
  return books.sort((a, b) => b.addedAt - a.addedAt);
}

export const getImage = async (...key: ImageKey) => (await db()).get("images", key);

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
