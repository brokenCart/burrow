import type { LanguageCode } from "./config/languages";
import { MOST_PDF_BYTES } from "./config/limits";
import { getBook, getImage, PDF_FILE, saveChapter } from "./db";
import { ask, LiveError } from "./live";
import { cutPages } from "./pdf/open";
import { pagesToBlocks } from "./pdf/text";
import type { ReadPage } from "./sarvam/pages";
import type { Book, Chapter } from "./types";

const running = new Map<string, Promise<Book>>();

/** Has the pages of a PDF's chapter read, and keeps the text. Returns the book with it. */
export function readChapter(book: Book, chapter: Chapter): Promise<Book> {
  const key = `${book.id} ${chapter.id}`;
  // Two screens asking for the same chapter must not pay for it twice.
  const already = running.get(key);
  if (already) return already;
  const work = read(book.id, chapter.id).finally(() => running.delete(key));
  running.set(key, work);
  return work;
}

async function read(bookId: string, chapterId: string): Promise<Book> {
  const [stored, file] = await Promise.all([getBook(bookId), getImage(bookId, PDF_FILE)]);
  const chapter = stored?.book.chapters.find(({ id }) => id === chapterId);
  if (!stored || !chapter?.pages || !file) throw new LiveError({ problem: "unavailable" });
  // Another tab may have read it since this one opened the book.
  if (!chapter.unread) return stored.book;

  const lang = stored.book.sourceLang as LanguageCode;
  const [first, last] = chapter.pages;
  const done = chapter.partlyRead ?? { last: first - 1, pages: [] };
  const parts = await cutPages(await file.arrayBuffer(), [done.last + 1, last], MOST_PDF_BYTES).catch((error: unknown) => {
    // What opens a PDF isn't kept for offline use.
    throw navigator.onLine === false ? new LiveError({ problem: "offline" }) : error;
  });
  // Only a single page can still be too large, and it would be refused.
  if (parts.some(({ data }) => data.length > MOST_PDF_BYTES)) throw new LiveError({ problem: "invalid" });

  for (const { data, pages: count } of parts) {
    const answer = await ask<{ pages: ReadPage[] }>("pages", { lang, pages: count, pdf: toBase64(data) });
    done.pages.push(...answer.pages);
    done.last += count;
    // Each part counts against the reader's day, so it is kept even if the next one fails.
    if (done.last < last) await saveChapter(bookId, { ...chapter, partlyRead: done });
  }
  return saveChapter(bookId, {
    id: chapter.id,
    title: chapter.title,
    pages: chapter.pages,
    blocks: pagesToBlocks(done.pages, chapter.id, chapter.title, lang),
  });
}

function toBase64(data: Uint8Array): string {
  const pieces: string[] = [];
  // Too many letters at once are more than a function can be given.
  for (let at = 0; at < data.length; at += 0x8000) pieces.push(String.fromCharCode(...data.subarray(at, at + 0x8000)));
  return btoa(pieces.join(""));
}
