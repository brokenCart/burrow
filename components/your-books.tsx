"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ChangeEvent, useRef, useState } from "react";
import { addBook, AddBookError } from "@/lib/add-book";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { useInAppBrowser } from "@/lib/sign-in";
import { placeKey, useStored } from "@/lib/stored";
import type { Book } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { booksChanged } from "@/lib/use-books";
import { useBookName } from "@/lib/use-names";
import { BookCover } from "./book-cover";
import { OutlineButton } from "./button";
import { RemoveBook } from "./remove-book";
import { Soft } from "./soft";

/** One of the reader's books. */
function BookRow({ book, onRemove }: { book: Book; onRemove: () => void }) {
  const wanted = useLanguage();
  const name = useBookName(book, wanted);
  // Keeps its place while the translated name is read from this device, so that the other one doesn't flash by.
  const title = name?.title ?? { text: book.title, lang: book.sourceLang };
  const { author } = name ?? {};
  const place = useStored(placeKey(book.id));
  const stage = `${wanted} ${!!name}`;
  return (
    <li data-loading={name ? undefined : ""} className={`flex items-start ${name ? "" : "invisible"}`}>
      <Link href={place ?? `/book/${book.id}`} className="press -ml-3 flex min-w-0 flex-1 items-center gap-4 py-4 pl-3">
        <BookCover book={book} title={title} stage={stage} className="h-16 w-12 text-title" />
        <span className="min-w-0">
          <Soft key={stage} {...title} className="line-clamp-2 font-semibold" />
          {author && (
            <Soft key={`author ${stage}`} {...author} className="block truncate text-label text-muted" />
          )}
        </span>
      </Link>
      <div className="mt-2">
        <RemoveBook title={title.text} onRemove={onRemove} />
      </div>
    </li>
  );
}

/** The reader's own books, except the one at the top of the library, and the button that adds one. */
export function YourBooks({
  ui,
  books,
  hasFirst,
  incomplete,
  onRemove,
}: {
  ui: LanguageCode;
  books: Book[];
  /** Whether one of their books is at the top. If it is the only one, there is no list to name. */
  hasFirst: boolean;
  /** The titles of the books whose files have to be added again. */
  incomplete: string[];
  onRemove: (bookId: string) => void;
}) {
  const { t } = uiText(ui);
  const router = useRouter();
  const failures = { ...t.addFailed, offline: t.problems.offline };
  const input = useRef<HTMLInputElement>(null);
  const inApp = useInAppBrowser();
  const [state, setState] = useState<"ready" | "adding" | AddBookError["reason"]>("ready");
  /** The last file chosen, kept in case the reader has to say which language it is in. */
  const [file, setFile] = useState<File>();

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
      const bookId = await addBook(chosen, lang);
      booksChanged();
      router.push(`/book/${bookId}`);
    } catch (error) {
      setState(error instanceof AddBookError ? error.reason : "unreadable");
    }
  }

  return (
    <section aria-label={t.yourBooks} className="flex max-w-md flex-col">
      {(books.length > 0 || !hasFirst) && <h2 className="text-section font-semibold">{t.yourBooks}</h2>}
      {books.length > 0 && (
        <ul className="mt-1 divide-y divide-rule">
          {books.map((book) => (
            <BookRow key={book.id} book={book} onRemove={() => onRemove(book.id)} />
          ))}
        </ul>
      )}
      <input ref={input} type="file" accept=".epub,application/epub+zip,.pdf,application/pdf" onChange={choose} hidden />
      <OutlineButton onClick={() => input.current!.click()} disabled={state === "adding" || inApp} className="mt-3">
        {t.addBook}
      </OutlineButton>
      {state === "adding" && <div aria-hidden className="working mt-3 h-1" />}
      <p role="status" className={`mt-2 text-label ${state in failures || state === "unknownLanguage" || inApp ? "" : "text-muted"}`}>
        {inApp
          ? t.openInBrowser
          : state === "ready"
            ? t.bookStays
            : state === "adding"
              ? t.addingBook
              : state === "unknownLanguage"
                ? t.askBookLanguage
                : failures[state]}
      </p>
      {state === "ready" && incomplete.length > 0 && <p className="mt-2 text-label">{t.addAgain(incomplete.join(", "))}</p>}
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
