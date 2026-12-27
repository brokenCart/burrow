"use client";

import { getStored, placeKey } from "@/lib/stored";
import type { Book } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { useBookName } from "@/lib/use-names";
import { BookCover } from "./book-cover";
import { LinkButton } from "./button";
import { LeftOff, useLeftOff } from "./left-off";
import { RemoveBook } from "./remove-book";
import { Soft } from "./soft";

/** The book the reader was in last, at the top of the library, with a button back to their place. */
export function LastBook({ book, onRemove }: { book: Book; onRemove: () => void }) {
  const wanted = useLanguage();
  const { t } = uiText(wanted);
  const name = useBookName(book, wanted);
  // Keeps its place while the translated name is read, as in the list of books.
  const title = name?.title ?? { text: book.title, lang: book.sourceLang };
  const stage = `${wanted} ${!!name}`;
  const place = getStored(placeKey(book.id));
  const before = useLeftOff(book.id, place, wanted);
  const ready = name && before;
  return (
    <section data-loading={ready ? undefined : ""} className={`flex max-w-md flex-col ${ready ? "" : "invisible"}`}>
      <div className="flex items-start gap-4">
        <BookCover book={book} title={title} stage={stage} className="h-28 w-21 text-headline" />
        <div className="min-w-0 flex-1 self-center">
          <Soft key={stage} as="h2" {...title} className="line-clamp-4 font-reading text-subhead font-medium text-balance break-words" />
          {name?.author && (
            <Soft key={`author ${stage}`} as="p" {...name.author} className="mt-1 line-clamp-2" />
          )}
        </div>
        <RemoveBook title={title.text} onRemove={onRemove} />
      </div>
      <LeftOff cards={before} lang={wanted} />
      <LinkButton href={place ?? `/book/${book.id}`} className="mt-5">
        {place ? t.resume : t.start}
      </LinkButton>
    </section>
  );
}
