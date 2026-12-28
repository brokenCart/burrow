import { LANGUAGES, type LanguageCode } from "./config/languages";
import { EPUB_FILE, getBook, getImage, keepFile, PDF_FILE, replaceBook, saveBook, type StoredBook } from "./db";
import { UNKNOWN } from "./epub/language";
import { MissingTextError, parseEpub } from "./epub/parse";
import { READER } from "./epub/reader";
import { type Moves, movesBetween } from "./move-book";
import { isPdf, parsePdf } from "./pdf/open";
import { movePlace } from "./stored";
import type { Book } from "./types";

const MAX_MEGABYTES = 100;
const IMAGE_TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
};

export class AddBookError extends Error {
  constructor(readonly reason: "unreadable" | "noText" | "tooBig" | "language" | "unknownLanguage" | "storage" | "offline") {
    super(reason);
  }
}

/**
 * Reads an EPUB or a PDF on this device and saves it here. Nothing is uploaded. Returns the book's ID.
 * The text of a PDF is only read when a chapter is opened: see read-chapter.ts.
 * An EPUB that is here already is read again, because Burrow may have learned to read it better since.
 * If it fails with "unknownLanguage", ask the reader and call it again with their answer.
 */
export async function addBook(file: File, chosenLang?: LanguageCode): Promise<string> {
  if (file.size > MAX_MEGABYTES * 1024 * 1024) throw new AddBookError("tooBig");

  let id: string;
  let book: Book;
  let pdf = false;
  const images = new Map<string, Blob>();
  try {
    const data = await file.arrayBuffer();
    // The same file always gets the same ID, so what was made for it can be kept when it is added again.
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
    id = [...hash.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    pdf = isPdf(data);
    const saved = (await getBook(id).catch(() => undefined))?.book;
    if (saved) {
      // If it fails, the copy that is here can still be read.
      if (!pdf) await renew(saved, data, chosenLang).catch(() => {});
      return id;
    }

    if (pdf) {
      images.set(PDF_FILE, new Blob([data], { type: "application/pdf" }));
      book = await parsePdf(data, id, file.name, chosenLang);
    } else {
      book = await readEpub(data, id, images, chosenLang);
    }
  } catch (error) {
    if (error instanceof MissingTextError) throw new AddBookError("noText");
    // What opens a PDF is too large to keep for offline use, so the file itself may be fine.
    throw new AddBookError(pdf && navigator.onLine === false ? "offline" : "unreadable");
  }

  if (book.sourceLang === UNKNOWN) throw new AddBookError("unknownLanguage");
  if (!(book.sourceLang in LANGUAGES)) throw new AddBookError("language");
  try {
    if (pdf) await saveBook(book, images);
    else await withoutFileIfFull(images, () => saveBook(book, images, READER));
  } catch {
    throw new AddBookError("storage");
  }
  // Asks the browser not to clear the reader's books when space runs low.
  navigator.storage?.persist?.().catch(() => {});
  return id;
}

/** The file is only kept to read it again some day, so a book that fits without it is saved without it. */
async function withoutFileIfFull(images: Map<string, Blob>, save: () => Promise<void>) {
  try {
    await save();
  } catch {
    images.delete(EPUB_FILE);
    await save();
  }
}

/** Reads a saved EPUB again, and moves what was made for it. Returns the moves, unless it was read just as before. */
async function renew(saved: Book, data: ArrayBuffer, chosenLang?: LanguageCode): Promise<Moves | undefined> {
  const images = new Map<string, Blob>();
  let book = await readEpub(data, saved.id, images, chosenLang);
  // The reader has said before which language it is in.
  if (book.sourceLang === UNKNOWN) book = await readEpub(data, saved.id, images, saved.sourceLang as LanguageCode);
  if (!(book.sourceLang in LANGUAGES) || JSON.stringify(saved) === JSON.stringify(book)) {
    await withoutFileIfFull(images, () => keepFile(saved.id, READER, images.get(EPUB_FILE)));
    return;
  }
  const moves = movesBetween(saved, book);
  await withoutFileIfFull(images, () => replaceBook(saved, book, images, moves, READER));
  movePlace(saved.id, moves);
  return moves;
}

const running = new Map<string, Promise<Moves | undefined>>();

/** Reads a book again from the file that was kept, if Burrow reads EPUBs better now. Two parts of a page can ask at once. */
export function readAgain({ book, readBy }: StoredBook): Promise<Moves | undefined> {
  if (readBy === READER) return Promise.resolve(undefined);
  const already = running.get(book.id);
  if (already) return already;
  const reading = getImage(book.id, EPUB_FILE)
    // There was no room for the file. From now on the library asks for it.
    .then(async (file) => {
      if (!file) return void (await keepFile(book.id));
      return renew(book, await file.arrayBuffer()).catch(async (error: unknown) => {
        if (!(error instanceof MissingTextError)) throw error;
        // It was added when Burrow couldn't tell. It stays as it is, and isn't read again each time.
        await keepFile(book.id, READER, file);
        return undefined;
      });
    })
    .finally(() => running.delete(book.id));
  running.set(book.id, reading);
  return reading;
}

/** Reads an EPUB, and its pictures into the map. */
async function readEpub(data: ArrayBuffer, id: string, images: Map<string, Blob>, chosenLang?: LanguageCode): Promise<Book> {
  const epub = await parseEpub(data, id, undefined, chosenLang);
  const { book } = epub;
  images.set(EPUB_FILE, new Blob([data], { type: "application/epub+zip" }));
  const sources = new Set(book.chapters.flatMap((c) => c.blocks.flatMap((b) => (b.type === "img" ? [b.src] : []))));
  if (book.cover) sources.add(book.cover);
  for (const src of sources) {
    const type = IMAGE_TYPES[src.split(".").at(-1)!.toLowerCase()];
    // A missing picture is no reason to refuse the book.
    const bytes = type && (await epub.readImage(src).catch(() => undefined));
    if (bytes) images.set(src, new Blob([bytes as Uint8Array<ArrayBuffer>], { type }));
  }
  return book;
}
