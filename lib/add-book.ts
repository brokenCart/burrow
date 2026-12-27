import { LANGUAGES, type LanguageCode } from "./config/languages";
import { getBook, PDF_FILE, saveBook } from "./db";
import { UNKNOWN } from "./epub/language";
import { parseEpub } from "./epub/parse";
import { isPdf, parsePdf } from "./pdf/open";
import type { Book } from "./types";

const MAX_MEGABYTES = 100;
const IMAGE_TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
};

export class AddBookError extends Error {
  constructor(readonly reason: "unreadable" | "tooBig" | "language" | "unknownLanguage" | "storage" | "offline") {
    super(reason);
  }
}

/**
 * Reads an EPUB or a PDF on this device and saves it here. Nothing is uploaded. Returns the book's ID.
 * The text of a PDF is only read when a chapter is opened: see read-chapter.ts.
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
    // The same file always gets the same ID, so adding it again keeps what was made for it.
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
    id = [...hash.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const saved = (await getBook(id).catch(() => undefined))?.book;
    if (saved && (saved.cover || saved.chapters.some(({ pages }) => pages))) return id;

    pdf = isPdf(data);
    if (pdf) {
      images.set(PDF_FILE, new Blob([data], { type: "application/pdf" }));
      book = await parsePdf(data, id, file.name, chosenLang);
    } else {
      book = await readEpub(data, id, images, saved, chosenLang);
    }
  } catch {
    // What opens a PDF is too large to keep for offline use, so the file itself may be fine.
    throw new AddBookError(pdf && navigator.onLine === false ? "offline" : "unreadable");
  }

  if (book.sourceLang === UNKNOWN) throw new AddBookError("unknownLanguage");
  if (!(book.sourceLang in LANGUAGES)) throw new AddBookError("language");
  try {
    await saveBook(book, images);
  } catch {
    throw new AddBookError("storage");
  }
  // Asks the browser not to clear the reader's books when space runs low.
  navigator.storage?.persist?.().catch(() => {});
  return id;
}

/** Reads an EPUB, and its pictures into the map. */
async function readEpub(data: ArrayBuffer, id: string, images: Map<string, Blob>, saved?: Book, chosenLang?: LanguageCode): Promise<Book> {
  const epub = await parseEpub(data, id, undefined, chosenLang);
  // A book saved before covers were kept only gains its cover: what was made for it depends on its text.
  const book = saved ? { ...saved, cover: epub.book.cover } : epub.book;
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
