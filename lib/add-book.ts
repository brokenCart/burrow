import { LANGUAGES, type LanguageCode } from "./config/languages";
import { getBook, saveBook } from "./db";
import { UNKNOWN } from "./epub/language";
import { parseEpub } from "./epub/parse";

const MAX_MEGABYTES = 100;
const IMAGE_TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
};

export class AddBookError extends Error {
  constructor(readonly reason: "unreadable" | "tooBig" | "language" | "unknownLanguage" | "storage") {
    super(reason);
  }
}

/**
 * Reads an EPUB on this device and saves it here. Nothing is uploaded. Returns the book's ID.
 * If it fails with "unknownLanguage", ask the reader and call it again with their answer.
 */
export async function addBook(file: File, chosenLang?: LanguageCode): Promise<string> {
  if (file.size > MAX_MEGABYTES * 1024 * 1024) throw new AddBookError("tooBig");

  let id: string;
  let book;
  const images = new Map<string, Blob>();
  try {
    const data = await file.arrayBuffer();
    // The same file always gets the same ID, so adding it again keeps what was made for it.
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
    id = [...hash.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const saved = (await getBook(id).catch(() => undefined))?.book;
    if (saved?.cover) return id;

    const epub = await parseEpub(data, id, undefined, chosenLang);
    // A book saved before covers were kept only gains its cover: what was made for it depends on its text.
    book = saved ? { ...saved, cover: epub.book.cover } : epub.book;
    const sources = new Set(book.chapters.flatMap((c) => c.blocks.flatMap((b) => (b.type === "img" ? [b.src] : []))));
    if (book.cover) sources.add(book.cover);
    for (const src of sources) {
      const type = IMAGE_TYPES[src.split(".").at(-1)!.toLowerCase()];
      // A missing picture is no reason to refuse the book.
      const bytes = type && (await epub.readImage(src).catch(() => undefined));
      if (bytes) images.set(src, new Blob([bytes as Uint8Array<ArrayBuffer>], { type }));
    }
  } catch {
    throw new AddBookError("unreadable");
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
