"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { addBook, AddBookError } from "@/lib/add-book";
import type { LanguageCode } from "@/lib/config/languages";
import { deleteBook, getImage, listBooks, type StoredBook } from "@/lib/db";
import { useInAppBrowser } from "@/lib/sign-in";
import { forget, getStored, placeKey } from "@/lib/stored";
import type { Book } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { OutlineButton } from "./button";
import { CloseIcon } from "./icons";

/** The space is kept for a book without a cover, so that the titles line up. */
function Cover({ bookId, src }: { bookId: string; src?: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!src) return;
    let current: string | undefined;
    let gone = false;
    getImage(bookId, src).then(
      (blob) => {
        if (blob && !gone) setUrl((current = URL.createObjectURL(blob)));
      },
      () => {},
    );
    return () => {
      gone = true;
      if (current) URL.revokeObjectURL(current);
    };
  }, [bookId, src]);
  return (
    <span className="block h-16 w-12 shrink-0 overflow-hidden bg-ink/5">
      {/* A picture from this device's storage, which next/image can't resize. The title is beside it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" className="size-full object-cover" />}
    </span>
  );
}

/** The reader's own books, and the button that adds one. */
export function YourBooks({ ui }: { ui: LanguageCode }) {
  const { t } = uiText(ui);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const inApp = useInAppBrowser();
  const [books, setBooks] = useState<StoredBook[]>([]);
  const [state, setState] = useState<"ready" | "adding" | AddBookError["reason"]>("ready");

  useEffect(() => {
    listBooks().then(setBooks, () => {});
  }, []);

  async function add(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // So that choosing the same file again counts as a change.
    event.target.value = "";
    if (!file) return;
    setState("adding");
    try {
      router.push(`/book/${await addBook(file)}`);
    } catch (error) {
      setState(error instanceof AddBookError ? error.reason : "unreadable");
    }
  }

  async function remove(book: Book) {
    if (!confirm(t.removeBook(book.title))) return;
    await deleteBook(book.id);
    forget(placeKey(book.id));
    setBooks(await listBooks());
  }

  return (
    <section className="flex max-w-md flex-col">
      <h2 className="text-title font-semibold">{t.yourBooks}</h2>
      {books.length > 0 && (
        <ul className="mt-1 divide-y divide-rule">
          {books.map(({ book }) => (
            <li key={book.id} className="flex items-start">
              <Link href={getStored(placeKey(book.id)) ?? `/book/${book.id}`} lang={book.sourceLang} className="flex min-w-0 flex-1 items-center gap-4 py-4">
                <Cover bookId={book.id} src={book.cover} />
                <span className="min-w-0">
                  <span className="line-clamp-2 font-semibold">{book.title}</span>
                  {book.author && <span className="block truncate text-label text-muted">{book.author}</span>}
                </span>
              </Link>
              <button
                type="button"
                aria-label={`${t.remove}: ${book.title}`}
                onClick={() => remove(book)}
                className="mt-2 -mr-3 flex size-tap shrink-0 items-center justify-center"
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input ref={input} type="file" accept=".epub,application/epub+zip" onChange={add} hidden />
      <OutlineButton onClick={() => input.current!.click()} disabled={state === "adding" || inApp} className="mt-3">
        {t.addBook}
      </OutlineButton>
      <p role="status" className={`mt-2 text-label ${state in t.addFailed || inApp ? "" : "text-muted"}`}>
        {inApp
          ? t.openInBrowser
          : state === "ready"
            ? t.bookStays
            : state === "adding"
              ? t.addingBook
              : t.addFailed[state]}
      </p>
    </section>
  );
}
