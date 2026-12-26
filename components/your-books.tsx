"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { addBook, AddBookError } from "@/lib/add-book";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { deleteBook, getImage, listBooks, type StoredBook } from "@/lib/db";
import { useInAppBrowser } from "@/lib/sign-in";
import { forget, getStored, placeKey } from "@/lib/stored";
import type { Book } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { OutlineButton } from "./button";
import { CloseIcon } from "./icons";

/** The first letter with its vowel signs, such as "कि", after any opening quotation mark. */
const firstLetter = (title: string) => {
  const start = title.slice(Math.max(0, title.search(/[\p{L}\p{N}]/u)));
  return [...new Intl.Segmenter().segment(start)][0]?.segment;
};

/** The book's cover, or the first letter of its title if it has none. */
function Cover({ book }: { book: Book }) {
  const { id, cover, title } = book;
  /** Undefined while it loads, null if there is no picture. */
  const [url, setUrl] = useState<string | null | undefined>(cover ? undefined : null);
  useEffect(() => {
    if (!cover) return;
    let current: string | undefined;
    let gone = false;
    getImage(id, cover).then(
      (blob) => {
        if (!gone) setUrl(blob ? (current = URL.createObjectURL(blob)) : null);
      },
      () => setUrl(null),
    );
    return () => {
      gone = true;
      if (current) URL.revokeObjectURL(current);
    };
  }, [id, cover]);
  return (
    <span aria-hidden className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden bg-card-blue">
      {url === null && <span className="font-reading text-title font-medium">{firstLetter(title)}</span>}
      {/* A picture from this device's storage, which next/image can't resize. The title is beside it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" onError={() => setUrl(null)} className="size-full object-cover" />}
    </span>
  );
}

/** The reader's own books, and the button that adds one. */
export function YourBooks({ ui, onRemove }: { ui: LanguageCode; onRemove: () => void }) {
  const { t } = uiText(ui);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const inApp = useInAppBrowser();
  const [books, setBooks] = useState<StoredBook[]>([]);
  const [state, setState] = useState<"ready" | "adding" | AddBookError["reason"]>("ready");
  /** The last file chosen, kept in case the reader has to say which language it is in. */
  const [file, setFile] = useState<File>();

  useEffect(() => {
    listBooks().then(setBooks, () => {});
  }, []);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    // So that choosing the same file again counts as a change.
    event.target.value = "";
    if (!chosen) return;
    setFile(chosen);
    void add(chosen);
  }

  async function add(chosen: File, lang?: LanguageCode) {
    setState("adding");
    try {
      router.push(`/book/${await addBook(chosen, lang)}`);
    } catch (error) {
      setState(error instanceof AddBookError ? error.reason : "unreadable");
    }
  }

  async function remove(book: Book) {
    if (!confirm(t.removeBook(book.title))) return;
    await deleteBook(book.id);
    forget(placeKey(book.id));
    setBooks(await listBooks());
    onRemove();
  }

  return (
    <section className="flex max-w-md flex-col">
      <h2 className="text-title font-semibold">{t.yourBooks}</h2>
      {books.length > 0 && (
        <ul className="mt-1 divide-y divide-rule">
          {books.map(({ book }) => (
            <li key={book.id} className="flex items-start">
              <Link href={getStored(placeKey(book.id)) ?? `/book/${book.id}`} lang={book.sourceLang} className="flex min-w-0 flex-1 items-center gap-4 py-4">
                <Cover book={book} />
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
      <input ref={input} type="file" accept=".epub,application/epub+zip" onChange={choose} hidden />
      <OutlineButton onClick={() => input.current!.click()} disabled={state === "adding" || inApp} className="mt-3">
        {t.addBook}
      </OutlineButton>
      <p role="status" className={`mt-2 text-label ${state in t.addFailed || state === "unknownLanguage" || inApp ? "" : "text-muted"}`}>
        {inApp
          ? t.openInBrowser
          : state === "ready"
            ? t.bookStays
            : state === "adding"
              ? t.addingBook
              : state === "unknownLanguage"
                ? t.askBookLanguage
                : t.addFailed[state]}
      </p>
      {state === "unknownLanguage" && file && (
        <div className="mt-3 flex flex-wrap gap-2">
          {(Object.keys(LANGUAGES) as LanguageCode[]).map((lang) => (
            <OutlineButton key={lang} lang={lang} className="font-names" onClick={() => add(file, lang)}>
              {LANGUAGES[lang].name}
            </OutlineButton>
          ))}
        </div>
      )}
    </section>
  );
}
