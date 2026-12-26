"use client";

import { useEffect, useState } from "react";
import { deleteBook, listBooks, type StoredBook } from "./db";
import { forgetPlace, lastReadAt, placeKey, getStored } from "./stored";

/** The list from the last time it was read, so that coming back to the library shows it at once. */
let known: StoredBook[] | undefined;

/** To be called when a book is added, or the library would first show the list without it. */
export const booksChanged = () => {
  known = undefined;
};

/** The book the reader was in last. If none has been opened yet, the one added last. */
export function lastRead(books: StoredBook[]): StoredBook | undefined {
  // Books opened before the time was kept have a place, but no time.
  const hasPlace = ({ book }: StoredBook) => Number(getStored(placeKey(book.id)) !== undefined);
  return books.toSorted(
    (a, b) => lastReadAt(b.book.id) - lastReadAt(a.book.id) || hasPlace(b) - hasPlace(a) || b.addedAt - a.addedAt,
  )[0];
}

/** The reader's own books, the newest first. Undefined until this device's storage has been read. */
export function useBooks() {
  const [books, setBooks] = useState(known);

  useEffect(() => {
    listBooks().then(
      (list) => setBooks((known = list)),
      () => setBooks((before) => before ?? []),
    );
  }, []);

  async function remove(bookId: string) {
    await deleteBook(bookId);
    forgetPlace(bookId);
    setBooks((known = await listBooks()));
  }
  return { books, remove };
}
