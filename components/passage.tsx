"use client";

import Link from "next/link";
import { Fragment, type MouseEvent, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Picture } from "@/lib/alice";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { savePassage } from "@/lib/db";
import { type Side, type TappedWord, wordAt } from "@/lib/page-text";
import { paragraphOf, pieces, readingUnits } from "@/lib/reading";
import { placeKey, setStored, useStored } from "@/lib/stored";
import type { Block, Card, Sentence, Translation } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { useMeanings } from "@/lib/use-meanings";
import { useSelectedText } from "@/lib/use-selected-text";
import { wordKey } from "@/lib/words";
import { LinkButton } from "./button";
import { ChapterEnd } from "./chapter-end";
import { BackIcon } from "./icons";
import { LineArt } from "./line-art";
import { type Done, SelectionBar } from "./selection-bar";
import { type Lookup, WordSheet } from "./word-sheet";

const VIEWS = ["translation", "both", "original"] as const;
type View = (typeof VIEWS)[number];
const VIEW_KEY = "burrow-view";

/** The part of the story that one card covers. */
export function Passage({
  bookId,
  chapterId,
  number,
  chapterTitle,
  card,
  nextCardId,
  sourceLang,
  lang,
  blocks,
  translations,
  pictures,
  meanings: meaningsSrc,
}: {
  bookId: string;
  chapterId: string;
  number: number;
  chapterTitle: string;
  card: Card;
  /** Missing on the last card. */
  nextCardId?: string;
  sourceLang: LanguageCode;
  lang: LanguageCode;
  blocks: Block[];
  translations: Translation[];
  pictures: Record<string, Picture>;
  meanings: string;
}) {
  const { lang: ui, t } = uiText(useLanguage());
  const savedView = useStored(VIEW_KEY);
  const view = VIEWS.find((name) => name === savedView) ?? "both";
  const [tapped, setTapped] = useState<TappedWord>();
  const [done, setDone] = useState<Done>();
  const header = useRef<HTMLElement>(null);
  const article = useRef<HTMLElement>(null);
  const { selected, hold } = useSelectedText(article);
  const { meanings, retry } = useMeanings(meaningsSrc);

  const translated = new Map(translations.map((item) => [item.sentenceId, item.text]));
  const feed = `/${bookId}/${chapterId}`;

  useEffect(() => setStored(placeKey(bookId), `${feed}#${card.id}`), [bookId, feed, card.id]);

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
    flushSync(() => {
      setTapped(undefined);
      setStored(VIEW_KEY, next);
    });
    // At the very top there is no place to keep.
    if (!place || window.scrollY === 0) return;
    const box = place.element.getBoundingClientRect();
    const through = place.through > 0 ? place.through * box.height : 0;
    window.scrollBy({ top: box.top + through - place.top, behavior: "instant" });
  }

  /** Opens the meaning of a tapped word, or closes the one that is open. */
  function tap(event: MouseEvent) {
    if (getSelection()?.isCollapsed === false) return;
    const word = wordAt(event.clientX, event.clientY);
    const same = word && tapped && word.sentenceId === tapped.sentenceId && word.side === tapped.side && word.start === tapped.start;
    setTapped(same ? undefined : word);
    retry();
  }

  useEffect(() => {
    if (!tapped) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTapped(undefined);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [tapped]);

  const sentences = new Map(
    blocks.flatMap((block) => (block.type === "p" ? block.sentences.map((s) => [s.id, s] as const) : [])),
  );

  function finish(result: Done) {
    setDone(result);
    hold(1500);
    setTimeout(() => setDone(undefined), 1500);
  }

  async function save() {
    if (!selected) return;
    const ids = selected.sentenceIds;
    const join = (textOf: (id: string) => string | undefined) => ids.map(textOf).join(" ");
    try {
      await savePassage({
        bookId,
        sentenceIds: ids,
        lang,
        text: join((id) => translated.get(id)),
        sourceLang,
        original: join((id) => sentences.get(id)?.text),
        href: `${feed}/${card.id}#${paragraphOf(ids[0]!)}`,
      });
      finish("saved");
    } catch {
      finish("saveFailed");
    }
  }

  async function copy() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.text);
      finish("copied");
    } catch {
      finish("copyFailed");
    }
  }

  const sentence = ({ id, text, emphasis }: Sentence, side: Side) => {
    const marked = tapped?.sentenceId === id && tapped.side === side ? tapped : undefined;
    const matches = selected && selected.side !== side && selected.sentenceIds.includes(id);
    return (
      <Fragment key={id}>
        <span
          data-sentence={id}
          data-side={side}
          className={matches ? "box-decoration-clone bg-selection text-ink" : undefined}
        >
          {pieces({ text, emphasis }, marked && [marked.start, marked.end]).map((piece, i) => {
            const content = piece.marked ? <mark className="tapped">{piece.text}</mark> : piece.text;
            return piece.emphasised ? <em key={i}>{content}</em> : <Fragment key={i}>{content}</Fragment>;
          })}
        </span>{" "}
      </Fragment>
    );
  };

  const translation = (list: Sentence[]) => (
    <p lang={lang} className="font-reading text-passage">
      {list.map(({ id }) => sentence({ id, text: translated.get(id) ?? "" }, "translation"))}
    </p>
  );

  const original = (list: Sentence[]) => (
    <p
      lang={sourceLang}
      className={`font-original ${view === "both" ? "mt-3 text-original text-muted" : "text-passage"}`}
    >
      {list.map((item) => sentence(item, "original"))}
    </p>
  );

  function find(word: TappedWord): Lookup {
    if (typeof meanings === "string") return meanings;
    return meanings[word.side === "translation" ? lang : sourceLang]?.[wordKey(word.text)];
  }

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
            href={`${feed}#${card.id}`}
            replace
            aria-label={t.toCard}
            className="flex size-tap shrink-0 items-center justify-center"
          >
            <BackIcon />
          </Link>
          <h1 className="truncate pt-1 text-title font-semibold">
            {t.chapter(number)}: <span lang={lang}>{chapterTitle}</span>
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

      <article ref={article} onClick={tap} className="relative flex flex-col gap-8 px-gutter pt-5 pb-12">
        {blocks.map((block) => {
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
        {selected && (
          <SelectionBar ui={ui} style={selected.barAt} done={done} onSave={save} onCopy={copy} />
        )}
      </article>
      <footer className={`px-gutter pb-[calc(env(safe-area-inset-bottom)+2.5rem)] ${tapped ? "mb-40" : ""}`}>
        {nextCardId ? (
          <LinkButton href={`${feed}#${nextCardId}`} replace className="w-full">
            {t.nextCard}
          </LinkButton>
        ) : (
          <ChapterEnd ui={ui} number={number} />
        )}
      </footer>
      {tapped && !selected && (
        <WordSheet
          word={tapped}
          wordLang={tapped.side === "translation" ? lang : sourceLang}
          matchLang={tapped.side === "translation" ? sourceLang : lang}
          meaningLang={lang}
          found={find(tapped)}
          ui={ui}
        />
      )}
    </main>
  );
}
