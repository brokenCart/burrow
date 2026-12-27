import { AddBookError } from "./add-book";
import type { LanguageCode } from "./config/languages";
import { addNames, getBook, saveBook } from "./db";
import { SHELF } from "./shelf";
import type { Book } from "./types";

/** Puts a book from the shelf among the reader's own, on this device. Returns its ID. */
export async function addShelfBook(id: string): Promise<string> {
  // One that is here already keeps everything that was made for it.
  if (await getBook(id).catch(() => undefined)) return id;
  let book: Book;
  const images = new Map<string, Blob>();
  try {
    const load = async (path: string) => {
      const response = await fetch(`/books/shelf/${path}`);
      if (!response.ok) throw new Error(`The shelf has no ${path}.`);
      return response;
    };
    book = (await (await load(`${id}.json`)).json()) as Book;
    const pictures = new Set(book.chapters.flatMap(({ blocks }) => blocks.flatMap((b) => (b.type === "img" ? [b.src] : []))));
    if (book.cover) pictures.add(book.cover);
    await Promise.all([...pictures].map(async (src) => images.set(src, await (await load(src)).blob())));
  } catch {
    throw new AddBookError("offline");
  }
  try {
    await saveBook(book, images);
  } catch {
    throw new AddBookError("storage");
  }
  // The shelf already has these in every language, so they aren't translated again.
  const names = SHELF.find((item) => item.id === id)?.names;
  if (names) {
    await Promise.all(
      (Object.keys(names) as LanguageCode[])
        .filter((other) => other !== book.sourceLang)
        .map((other) => {
          const [title, author] = names[other];
          return addNames(id, other, { [book.title]: title, ...(book.author ? { [book.author]: author } : {}) });
        }),
    ).catch(() => {});
  }
  navigator.storage?.persist?.().catch(() => {});
  return id;
}
