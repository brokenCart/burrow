"use client";

import { useState } from "react";
import type { Picture } from "@/lib/alice";
import { SITE } from "@/lib/config/site";
import { uiText } from "@/lib/ui-text";
import { useReadingDays } from "@/lib/stored";
import { lastRead, needsFile, useBooks } from "@/lib/use-books";
import { useLanguage } from "@/lib/use-language";
import { Account } from "./account";
import { type Demo, DemoBook } from "./demo-book";
import { Guide } from "./guide";
import { Install } from "./install";
import { LanguagePicker } from "./language-picker";
import { LastBook } from "./last-book";
import { LegalLinks } from "./legal-links";
import { LineArt } from "./line-art";
import { ReadingSettings } from "./reading-settings";
import { SavedPassages } from "./saved-passages";
import { Shelf } from "./shelf";
import { LibrarySkeleton } from "./skeleton";
import { MyWords } from "./word-list";
import { YourBooks } from "./your-books";

export function Library({ picture, demo }: { picture: Picture; demo: Demo }) {
  const wanted = useLanguage();
  const { lang: ui, t } = uiText(wanted);
  /** Removing a book also removes what was saved from it, so those lists are read again. */
  const [removed, setRemoved] = useState(0);
  const { books, remove } = useBooks();
  const days = useReadingDays();
  const last = books && lastRead(books)?.book;
  const others = books?.map(({ book }) => book).filter(({ id }) => id !== last?.id) ?? [];

  async function removeBook(bookId: string) {
    await remove(bookId);
    setRemoved((n) => n + 1);
  }

  return (
    <main lang={ui} className="md:grid md:min-h-svh md:grid-cols-2">
      <div className="flex h-[62svh] min-h-[min(24rem,80svh)] flex-col bg-card-red md:sticky md:top-0 md:z-10 md:h-svh">
        <header className="relative z-10 flex flex-wrap items-start justify-between gap-x-4 px-gutter pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <h1 lang="en" className="text-headline font-bold">
            {SITE.name}
          </h1>
          <div className="ml-auto flex items-center gap-1">
            <Install ui={ui} />
            <LanguagePicker value={wanted} ui={ui} />
            <Guide ui={ui} ready={!!books} />
            <ReadingSettings ui={ui} sample={t.alice.title} />
          </div>
          <p className="basis-full text-label">
            <span className="block max-w-64">{SITE.tagline[ui]}</span>
          </p>
        </header>
        <div className="relative m-gutter mb-0 min-h-0 flex-1">
          <LineArt picture={picture} alt="" className="absolute inset-0 size-full object-contain object-bottom" />
        </div>
      </div>

      {/* Which book comes first isn't known until the reader's books have been read. */}
      <div
        data-waiting={books ? undefined : ""}
        className="relative flex flex-col gap-10 px-gutter pt-6 pb-[calc(env(safe-area-inset-bottom)+2.5rem)] md:justify-center md:px-12"
      >
        {!books && (
          <div className="until-shown visible absolute inset-0 flex flex-col px-gutter pt-6 md:justify-center md:px-12">
            <LibrarySkeleton />
          </div>
        )}
        {last ? (
          <LastBook key={last.id} book={last} onRemove={() => removeBook(last.id)} />
        ) : (
          <DemoBook demo={demo} first />
        )}

        <SavedPassages ui={ui} removed={removed} />

        <MyWords ui={ui} removed={removed} />

        <YourBooks ui={ui} books={others} hasFirst={!!last} incomplete={books?.filter(needsFile).map(({ book }) => book.title) ?? []} onRemove={removeBook} />

        {/* Before the shelf, where nothing the reader can see yet moves when the browser makes its offer. */}
        <Install ui={ui} row />

        {books && <Shelf ui={ui} added={books.map(({ book }) => book.id)} />}

        {last && <DemoBook demo={demo} />}

        <div>
          {days > 0 && <p className="mb-3 text-label text-muted">{t.daysRead(days)}</p>}
          <Account ui={ui} />
          <LegalLinks ui={ui} />
        </div>
      </div>
    </main>
  );
}
