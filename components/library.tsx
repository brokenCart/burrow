"use client";

import { useState } from "react";
import type { Picture } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";
import { SITE } from "@/lib/config/site";
import { placeKey, useStored } from "@/lib/stored";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { Account } from "./account";
import { LinkButton } from "./button";
import { LanguagePicker } from "./language-picker";
import { LineArt } from "./line-art";
import { ReadingSettings } from "./reading-settings";
import { SavedPassages } from "./saved-passages";
import { MyWords } from "./word-list";
import { YourBooks } from "./your-books";

export type FeaturedBook = {
  id: string;
  href: string;
  picture: Picture;
  /** The languages it ships in. Any other is made live. */
  ready: LanguageCode[];
};

export function Library({ featured }: { featured: FeaturedBook }) {
  const wanted = useLanguage();
  const { lang: ui, t } = uiText(wanted);
  /** Removing a book also removes what was saved from it, so those lists are read again. */
  const [removed, setRemoved] = useState(0);
  const place = useStored(placeKey(featured.id));

  return (
    <main lang={ui} className="md:grid md:min-h-svh md:grid-cols-2">
      <div className="flex h-[62svh] min-h-96 flex-col bg-card-red md:h-auto">
        <header className="relative z-10 flex flex-wrap items-start justify-between gap-x-4 px-gutter pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <h1 lang="en" className="text-headline font-bold">
            {SITE.name}
          </h1>
          <div className="flex items-center gap-1">
            <LanguagePicker value={wanted} ui={ui} />
            <ReadingSettings ui={ui} sample={t.alice.title} />
          </div>
          <p className="basis-full text-label">
            <span className="block max-w-64">{SITE.tagline[ui]}</span>
          </p>
        </header>
        <div className="relative m-gutter mb-0 min-h-0 flex-1">
          <LineArt picture={featured.picture} alt="" className="absolute inset-0 size-full object-contain object-bottom" />
        </div>
      </div>

      <div className="flex flex-col gap-10 px-gutter pt-6 pb-[calc(env(safe-area-inset-bottom)+2.5rem)] md:justify-center md:px-12">
        <section className="flex max-w-md flex-col">
          <h2 className="font-reading text-headline font-medium text-balance">
            {t.alice.title}
          </h2>
          <p className="mt-1.5">{t.alice.author}</p>
          <LinkButton href={place ?? featured.href} className="mt-5">
            {place ? t.resume : t.start}
          </LinkButton>
          {/* Always present, so that screen readers announce the message when it appears. */}
          <p className="mt-3 text-label text-muted empty:mt-0" role="status">
            {!featured.ready.includes(wanted) && t.onlyIn(t.alice.title, wanted, featured.ready[0]!)}
          </p>
        </section>

        <SavedPassages ui={ui} removed={removed} />

        <MyWords ui={ui} removed={removed} />

        <YourBooks ui={ui} onRemove={() => setRemoved((n) => n + 1)} />

        <Account ui={ui} />
      </div>
    </main>
  );
}
