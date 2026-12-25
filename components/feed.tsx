"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { ReadyChapter } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";
import { placeKey, setStored } from "@/lib/stored";
import { spokenWords } from "@/lib/spoken";
import { uiText } from "@/lib/ui-text";
import { useCardAudio } from "@/lib/use-card-audio";
import { pickReady, useLanguage } from "@/lib/use-language";
import { LinkButton, OutlineButton } from "./button";
import { ChapterEnd } from "./chapter-end";
import { BackIcon, PauseIcon, PlayIcon } from "./icons";
import { LanguagePicker } from "./language-picker";
import { LineArt } from "./line-art";
import { SpokenText } from "./spoken-text";

const COLORS = ["bg-card-red", "bg-card-blue"];
/** In characters. */
const SHORT_HEADLINE = 30;

export function Feed({ bookId, sourceLang, chapter, number, pictures, languages }: ReadyChapter) {
  const wanted = useLanguage();
  const { lang: ui, t } = uiText(wanted);
  const { lang, text } = pickReady(languages, wanted);
  const feed = `/${bookId}/${chapter.id}`;
  const { playing, word, failed, toggle, stop } = useCardAudio();
  const main = useRef<HTMLElement>(null);

  // Remember the card that fills the screen.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const shown = entries.find((entry) => entry.isIntersecting);
        if (shown) setStored(placeKey(bookId), `${feed}#${shown.target.id}`);
      },
      { threshold: 0.6 },
    );
    main.current!.querySelectorAll("article").forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [bookId, feed, lang]);

  // A card stops talking when the reader swipes past it.
  useEffect(() => {
    const card = playing && document.getElementById(playing);
    if (!card) return;
    const observer = new IntersectionObserver(([entry]) => entry!.isIntersecting || stop(), { threshold: 0.3 });
    observer.observe(card);
    return () => observer.disconnect();
  }, [playing, stop]);

  return (
    <main ref={main} data-feed lang={ui}>
      {text.cards.map((card, index) => {
        const picture = card.imageId ? pictures[card.imageId] : undefined;
        const image = chapter.blocks.find((block) => block.id === card.imageId);
        const spoken = playing === card.id ? word : -1;
        const headline = <SpokenText text={card.headline} word={spoken} />;
        return (
          <article
            key={card.id}
            id={card.id}
            className="flex min-h-[calc(100svh-4.75rem)] snap-start flex-col md:grid md:grid-cols-2"
          >
            <div className={`flex flex-1 flex-col ${COLORS[index % COLORS.length]}`}>
              {index === 0 && (
                <header className="flex flex-wrap items-start justify-between pr-gutter pl-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
                  <Link href="/" aria-label={t.toLibrary} className="flex size-tap shrink-0 items-center justify-center">
                    <BackIcon />
                  </Link>
                  <div className="min-w-0 flex-1 basis-28 pt-2.5 pr-3">
                    <h1 lang={lang} className="text-title font-semibold">
                      {text.title}
                    </h1>
                    <p className="text-label">
                      <span lang={lang}>{text.author}</span>, {t.chapter(number)}
                    </p>
                  </div>
                  <LanguagePicker value={lang} ui={ui} ready={Object.keys(languages) as LanguageCode[]} />
                </header>
              )}
              {picture ? (
                <div className="relative mx-gutter my-3 min-h-64 flex-1">
                  <LineArt
                    picture={picture}
                    alt={(image?.type === "img" && image.alt) || ""}
                    lang={sourceLang}
                    loading={index === 0 ? "eager" : "lazy"}
                    className="absolute inset-0 size-full object-contain"
                  />
                </div>
              ) : (
                <h2 lang={lang} className={`px-gutter py-5 font-reading font-medium text-balance md:my-auto md:px-12 ${card.headline.length > SHORT_HEADLINE ? "text-display" : "text-poster"}`}>
                  {headline}
                </h2>
              )}
            </div>
            <div className="flex flex-col bg-white px-gutter py-6 md:justify-center md:px-12">
              {picture && (
                <h2 lang={lang} className="mb-2 font-reading text-headline font-medium text-balance">
                  {headline}
                </h2>
              )}
              <p lang={lang} className="max-w-prose">
                <SpokenText text={card.body} word={spoken - spokenWords(card.headline).length} />
              </p>
              <div className="mt-6 flex max-w-md gap-2.5">
                <LinkButton href={`${feed}/${card.id}`} className="flex-1">
                  {t.readPassage}
                </LinkButton>
                <OutlineButton className="min-w-27" onClick={() => toggle(card.id, text.audio[card.id]!, text.timings[card.id]!)}>
                  {playing === card.id ? <PauseIcon /> : <PlayIcon />}
                  {playing === card.id ? t.pause : t.listen}
                </OutlineButton>
              </div>
              <p role="status" className="mt-2 text-label empty:mt-0">
                {failed === card.id && t.audioFailed}
              </p>
            </div>
          </article>
        );
      })}
      <footer className="snap-end px-gutter pt-8 pb-[calc(env(safe-area-inset-bottom)+2.5rem)] md:px-12">
        <ChapterEnd ui={ui} number={number} />
      </footer>
    </main>
  );
}
