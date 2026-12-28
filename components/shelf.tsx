"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AddBookError } from "@/lib/add-book";
import { addShelfBook } from "@/lib/add-shelf-book";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { type ShelfBook, shelfFor } from "@/lib/shelf";
import { uiText } from "@/lib/ui-text";
import { booksChanged } from "@/lib/use-books";

/** The language's name in the reader's own, or its own name where the browser doesn't know it. */
function nameOf(lang: LanguageCode, ui: LanguageCode) {
  if (ui === "en") return LANGUAGES[lang].english;
  try {
    const names = new Intl.DisplayNames([ui], { type: "language", fallback: "none" });
    // A browser without this language answers in another one.
    if (names.resolvedOptions().locale.split("-")[0] === ui) return names.of(lang) ?? LANGUAGES[lang].name;
  } catch {
    // As below.
  }
  return LANGUAGES[lang].name;
}

/** The book's own cover, or its title in its own script. */
function Cover({ book, blue, adding }: { book: ShelfBook; blue: boolean; adding: boolean }) {
  // Without a connection the picture can't be loaded.
  const [missing, setMissing] = useState(false);
  const cover = missing ? undefined : book.cover;
  return (
    <span
      aria-hidden
      lang={book.lang}
      className={`relative flex aspect-3/4 w-full items-center justify-center overflow-hidden ${cover ? "bg-white" : blue ? "bg-card-blue" : "bg-card-red"}`}
    >
      {cover ? (
        // Already the right size for this.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/books/shelf/${cover}`} alt="" loading="lazy" onError={() => setMissing(true)} className="size-full object-cover" />
      ) : (
        <span className="px-2 text-center font-names text-label font-semibold text-balance break-words md:text-title">{book.title}</span>
      )}
      {/* An edge, for a cover as pale as the page. */}
      <span className="absolute inset-0 border border-ink/15" />
      {adding && (
        <span className="absolute inset-x-0 bottom-0 bg-white pt-1 text-ink">
          <span className="working block h-1" />
        </span>
      )}
    </span>
  );
}

/** Books that are free to add with one tap, for a reader without a file. Those already added are in the list above it. */
export function Shelf({ ui, added }: { ui: LanguageCode; added: string[] }) {
  const { t } = uiText(ui);
  const router = useRouter();
  const [adding, setAdding] = useState<string>();
  const [failed, setFailed] = useState<"offline" | "storage">();
  // One that is being added stays until its page opens, so that the others don't move.
  const books = shelfFor(ui).filter(({ id }) => id === adding || !added.includes(id));
  if (books.length === 0) return null;

  async function add(id: string) {
    if (adding) return;
    setAdding(id);
    setFailed(undefined);
    try {
      await addShelfBook(id);
      booksChanged();
      router.push(`/book/${id}`);
    } catch (error) {
      setAdding(undefined);
      setFailed(error instanceof AddBookError && error.reason === "storage" ? "storage" : "offline");
    }
  }

  return (
    <section aria-labelledby="free-books" className="max-w-md">
      <h2 id="free-books" className="text-section font-semibold">
        {t.freeBooks}
      </h2>
      <p role="status" className={`mt-1 text-label ${failed ? "" : "text-muted"}`}>
        {adding ? t.addingBook : failed === "offline" ? t.problems.offline : failed ? t.addFailed.storage : t.freeBooksNote}
      </p>
      {/* The order changes with the language, and the browser would follow the book it was at. */}
      <ul
        key={ui}
        className="-mx-gutter mt-4 flex snap-x scroll-px-gutter gap-4 overflow-x-auto px-gutter pb-2 [scrollbar-width:thin] md:mx-0 md:grid md:grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] md:gap-x-4 md:gap-y-6 md:overflow-visible md:px-0"
      >
        {books.map((book, index) => {
          const [title, author] = book.names[ui];
          return (
            <li key={book.id} className="w-28 shrink-0 snap-start md:w-auto">
              <button
                type="button"
                onClick={() => add(book.id)}
                disabled={!!adding}
                className={`group block w-full text-left active:opacity-80 ${adding && adding !== book.id ? "opacity-50" : ""}`}
              >
                <Cover book={book} blue={index % 2 === 0} adding={adding === book.id} />
                <span className="mt-2 line-clamp-3 font-semibold wrap-break-word underline-offset-4 group-enabled:group-hover:underline">{title}</span>
                <span className="mt-0.5 line-clamp-2 text-label wrap-break-word text-muted">{author}</span>
                <span className="mt-0.5 block text-label text-muted">{nameOf(book.lang, ui)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
