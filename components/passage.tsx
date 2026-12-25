"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { ReadyChapter } from "@/lib/alice";
import { LANGUAGES } from "@/lib/config/languages";
import { cardOfParagraph, emphasisPieces, readingUnits } from "@/lib/reading";
import type { Sentence } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { pickReady, useLanguage } from "@/lib/use-language";
import { ChapterEnd } from "./chapter-end";
import { BackIcon } from "./icons";
import { LineArt } from "./line-art";

type View = "translation" | "both" | "original";

export function Passage({ bookId, sourceLang, chapter, number, pictures, languages }: ReadyChapter) {
  const router = useRouter();
  const wanted = useLanguage();
  const { lang: ui, t } = uiText(wanted);
  const { lang, text } = pickReady(languages, wanted);
  const [view, setView] = useState<View>("both");
  const header = useRef<HTMLElement>(null);
  const article = useRef<HTMLElement>(null);

  const translated = new Map(text.translations.map((item) => [item.sentenceId, item.text]));
  const feed = `/${bookId}/${chapter.id}`;

  /** The paragraph at the top of the screen, and how far through it the reader is. */
  function readingPosition() {
    const top = header.current!.getBoundingClientRect().bottom;
    for (const element of article.current!.querySelectorAll<HTMLElement>("section[id]")) {
      const box = element.getBoundingClientRect();
      if (box.bottom > top) return { element, top, through: (top - box.top) / box.height };
    }
  }

  /** Changes the languages shown without losing the reader's place. */
  function show(next: View) {
    const place = readingPosition();
    flushSync(() => setView(next));
    // At the very top there is no place to keep.
    if (!place || window.scrollY === 0) return;
    const box = place.element.getBoundingClientRect();
    const through = place.through > 0 ? place.through * box.height : 0;
    window.scrollBy({ top: box.top + through - place.top, behavior: "instant" });
  }

  /** Returns to the card for wherever the reader has got to, which may be a later one. */
  function backToCard(event: MouseEvent) {
    const card = cardOfParagraph(text.cards, readingPosition()?.element.id ?? "") ?? text.cards.at(-1);
    if (!card || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    router.replace(`${feed}#${card.id}`);
  }

  const translation = (sentences: Sentence[]) => (
    <p lang={lang} className="font-reading text-passage">
      {sentences.map((sentence) => (
        <span key={sentence.id} data-sentence={sentence.id}>
          {translated.get(sentence.id)}{" "}
        </span>
      ))}
    </p>
  );

  const original = (sentences: Sentence[]) => (
    <p
      lang={sourceLang}
      className={`font-original ${view === "both" ? "mt-3 text-original text-muted" : "text-passage"}`}
    >
      {sentences.map((sentence) => (
        <span key={sentence.id} data-sentence={sentence.id}>
          {emphasisPieces(sentence).map((piece, i) =>
            piece.emphasised ? <em key={i}>{piece.text}</em> : piece.text,
          )}{" "}
        </span>
      ))}
    </p>
  );

  const views: { value: View; label: string; lang: string }[] = [
    { value: "translation", label: LANGUAGES[lang].name, lang },
    { value: "both", label: t.both, lang: ui },
    { value: "original", label: LANGUAGES[sourceLang].name, lang: sourceLang },
  ];

  return (
    <main lang={ui} className="mx-auto max-w-2xl">
      <header ref={header} className="sticky top-0 z-10 bg-white px-gutter pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className="-ml-3.5 flex items-center">
          <Link
            href={feed}
            onClick={backToCard}
            aria-label={t.toCards}
            className="flex size-tap shrink-0 items-center justify-center"
          >
            <BackIcon />
          </Link>
          <h1 className="truncate pt-1 text-title font-semibold">
            {t.chapter(number)}: <span lang={lang}>{text.chapterTitle}</span>
          </h1>
        </div>
        <fieldset className="flex gap-6 border-b-[1.5px] border-rule">
          <legend className="sr-only">{t.view}</legend>
          {views.map((option) => (
            <label
              key={option.value}
              lang={option.lang}
              className="relative -mb-[1.5px] flex min-h-12 cursor-pointer items-center justify-center border-b-[2.5px] border-transparent has-checked:border-card-red has-checked:font-semibold has-focus-visible:outline-3 has-focus-visible:outline-handle"
            >
              <input
                type="radio"
                name="view"
                checked={view === option.value}
                onChange={() => show(option.value)}
                className="absolute -inset-x-2.5 inset-y-0 cursor-pointer opacity-0"
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      </header>

      <article ref={article} className="flex flex-col gap-8 px-gutter pt-5 pb-12">
        {chapter.blocks.map((block) => {
          if (block.type === "img") {
            const picture = pictures[block.id];
            return (
              picture && (
                <LineArt
                  key={block.id}
                  picture={picture}
                  alt={block.alt ?? ""}
                  lang={sourceLang}
                  className="mx-auto h-auto w-3/5"
                />
              )
            );
          }
          return (
            <section key={block.id} id={block.id} className="flex scroll-mt-32 flex-col gap-8">
              {view === "translation" && translation(block.sentences)}
              {view === "original" && original(block.sentences)}
              {view === "both" &&
                readingUnits(block.sentences).map((unit) => (
                  <div key={unit[0]!.id}>
                    {translation(unit)}
                    {original(unit)}
                  </div>
                ))}
            </section>
          );
        })}
      </article>
      <footer className="px-gutter pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
        <ChapterEnd ui={ui} number={number} action={{ href: "/", label: t.toLibrary }} />
      </footer>
    </main>
  );
}
