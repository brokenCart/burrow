"use client";

import type { Picture } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";
import { SITE } from "@/lib/config/site";
import { placeKey, useStored } from "@/lib/stored";
import { uiText } from "@/lib/ui-text";
import { pickReady, useLanguage } from "@/lib/use-language";
import { LinkButton, OutlineButton } from "./button";
import { LanguagePicker } from "./language-picker";
import { LineArt } from "./line-art";
import { SavedPassages } from "./saved-passages";

export type FeaturedBook = {
  id: string;
  href: string;
  picture: Picture;
  names: Partial<Record<LanguageCode, { title: string; author: string }>>;
};

export function Library({ featured }: { featured: FeaturedBook }) {
  const wanted = useLanguage();
  const { lang: ui, t } = uiText(wanted);
  const { lang, text } = pickReady(featured.names, wanted);
  const place = useStored(placeKey(featured.id));

  return (
    <main lang={ui} className="md:grid md:min-h-svh md:grid-cols-2">
      <div className="flex h-[62svh] min-h-96 flex-col bg-card-red md:h-auto">
        <header className="flex flex-wrap items-start justify-between gap-x-4 px-gutter pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <div className="flex-1 basis-40">
            <h1 lang="en" className="text-headline font-bold">
              {SITE.name}
            </h1>
            <p className="max-w-64 text-label">{SITE.tagline[ui]}</p>
          </div>
          <LanguagePicker value={wanted} ui={ui} />
        </header>
        <div className="relative m-gutter mb-0 min-h-0 flex-1">
          <LineArt picture={featured.picture} alt="" className="absolute inset-0 size-full object-contain object-bottom" />
        </div>
      </div>

      <div className="flex flex-col gap-10 px-gutter pt-6 pb-[calc(env(safe-area-inset-bottom)+2.5rem)] md:justify-center md:px-12">
        <section className="flex max-w-md flex-col">
          <h2 lang={lang} className="font-reading text-headline font-medium text-balance">
            {text.title}
          </h2>
          <p lang={lang}>{text.author}</p>
          <LinkButton href={place ?? featured.href} className="mt-5">
            {place ? t.resume : t.start}
          </LinkButton>
          {/* Always present, so that screen readers announce the message when it appears. */}
          <p className="mt-3 text-label text-muted empty:mt-0" role="status">
            {lang !== wanted && t.onlyIn(ui === "hi" ? text.title : "Alice", wanted, lang)}
          </p>
        </section>

        <SavedPassages ui={ui} />

        <section className="flex max-w-md flex-col">
          <h2 className="text-title font-semibold">{t.yourBooks}</h2>
          <OutlineButton disabled aria-describedby="add-later" className="mt-3">
            {t.addBook}
          </OutlineButton>
          <p id="add-later" className="mt-2 text-label text-muted">
            {t.addBookLater}
          </p>
        </section>
      </div>
    </main>
  );
}
