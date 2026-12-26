"use client";

import { getStored, placeKey } from "@/lib/stored";
import type { Book } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { useBookName } from "@/lib/use-names";
import { BookCover } from "./book-cover";
import { LinkButton } from "./button";
import { RemoveBook } from "./remove-book";

/** The book the reader was in last, at the top of the library, with a button back to their place. */
export function LastBook({ book, onRemove }: { book: Book; onRemove: () => void }) {
  const wanted = useLanguage();
  const { t } = uiText(wanted);
  const name = useBookName(book, wanted);
  // Keeps its place while the translated name is read, as in the list of books.
  const title = name?.title ?? { text: book.title, lang: book.sourceLang };
  const place = getStored(placeKey(book.id));
  return (
    <section className={`flex max-w-md flex-col ${name ? "" : "invisible"}`}>
      <div className="flex items-start gap-4">
        <BookCover book={book} title={title.text} className="h-28 w-21 text-headline" />
        <div className="min-w-0 flex-1 self-center">
          <h2 lang={title.lang} className="line-clamp-4 font-reading text-word font-medium text-balance break-words">
            {title.text}
          </h2>
          {name?.author && (
            <p lang={name.author.lang} className="mt-1 line-clamp-2">
              {name.author.text}
            </p>
          )}
        </div>
        <RemoveBook title={title.text} onRemove={onRemove} />
      </div>
      <LinkButton href={place ?? `/book/${book.id}`} className="mt-5">
        {place ? t.resume : t.start}
      </LinkButton>
    </section>
  );
}
