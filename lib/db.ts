import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { LanguageCode } from "./config/languages";
import type { Book, Card, Translation } from "./types";

export type StoredBook = { book: Book; addedAt: number };

/** What has been made so far for one chapter in one language. It grows batch by batch. */
export type ChapterResult = { translations: Translation[]; cards: Card[] };

type ChapterKey = [bookId: string, chapterId: string, lang: LanguageCode];
type ImageKey = [bookId: string, src: string];
type MeaningKey = [bookId: string, sentenceId: string, lang: LanguageCode, word: string];
type AudioKey = [lang: LanguageCode, text: string];

interface BurrowDB extends DBSchema {
  books: { key: string; value: StoredBook };
  images: { key: ImageKey; value: Blob };
  chapters: { key: ChapterKey; value: ChapterResult };
  meanings: { key: MeaningKey; value: string };
  audio: { key: AudioKey; value: Blob };
}

let connection: Promise<IDBPDatabase<BurrowDB>> | undefined;

function db() {
  connection ??= openDB<BurrowDB>("burrow", 1, {
    upgrade(database) {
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

export const getMeaning = async (...key: MeaningKey) => (await db()).get("meanings", key);
export const saveMeaning = async (key: MeaningKey, meaning: string) =>
  (await db()).put("meanings", meaning, key);

export const getAudio = async (...key: AudioKey) => (await db()).get("audio", key);
export const saveAudio = async (key: AudioKey, audio: Blob) => (await db()).put("audio", audio, key);
