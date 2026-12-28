"use client";

import Link from "next/link";
import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { Picture } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";
import { drawCard, sharePicture } from "@/lib/card-picture";
import { cardTextId, wordOnCard } from "@/lib/card-words";
import { saveWord } from "@/lib/db";
import { decoded } from "@/lib/decoded";
import { headlineSize, longestWord } from "@/lib/headline";
import { cardAt } from "@/lib/left-off";
import { isSameWord, type TappedWord, wordAt } from "@/lib/page-text";
import { setPlace } from "@/lib/stored";
import { spokenWords } from "@/lib/spoken";
import { uiText } from "@/lib/ui-text";
import type { Card, Chapter } from "@/lib/types";
import { type Clip, usePlayer } from "@/lib/use-player";
import { useWheelCards } from "@/lib/use-wheel-cards";
import { useWordCursor } from "@/lib/use-word-cursor";
import { cardToShow, goBack } from "@/lib/way-back";
import { LinkButton, OutlineButton } from "./button";
import { CardText } from "./card-text";
import { BackIcon, PauseIcon, PlayIcon, ShareIcon } from "./icons";
import { LanguagePicker } from "./language-picker";
import { LineArt } from "./line-art";
import { ProblemNote } from "./problem-note";
import { ReadingSettings } from "./reading-settings";
import { CardShape } from "./skeleton";
import { Soft } from "./soft";
import { WordKeysEntry, WordKeysHint } from "./word-keys";
import { type Lookup, meaningIn, WordSheet } from "./word-sheet";

export const COLORS = ["bg-card-red", "bg-card-blue"];

type HeaderProps = {
  title: string;
  author?: string;
  /** The language the title is written in. */
  titleLang: string;
  /** The language of the author's name, if it is another one. */
  authorLang?: string;
  number?: number;
  /** Shown when the chapter has no number. */
  chapterTitle?: string;
  /** The language of the chapter title, if it is another one. */
  chapterLang?: string;
  /** The reader's language. */
  lang: LanguageCode;
  back: string;
};

export function FeedHeader({ title, author, titleLang, authorLang = titleLang, number, chapterTitle, chapterLang = titleLang, lang, back }: HeaderProps) {
  const { lang: ui, t } = uiText(lang);
  return (
    <header className="relative z-10 flex flex-wrap items-start justify-between pr-gutter pl-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
      <Link
        href={back}
        onClick={goBack}
        aria-label={back === "/" ? t.toLibrary : t.toChapters}
        className="press flex size-tap shrink-0 items-center justify-center"
      >
        <BackIcon />
      </Link>
      <div className="min-w-0 flex-1 basis-28 pt-2.5 pr-3">
        <Soft key={lang} as="h1" text={title} lang={titleLang} className="line-clamp-2 text-title font-semibold" />
        <p className="text-label">
          {author && <Soft key={`author ${lang}`} text={`${author}${number || chapterTitle ? ", " : ""}`} lang={authorLang} />}
          {number ? <span className="whitespace-nowrap">{t.chapter(number)}</span> : chapterTitle && <Soft key={lang} text={chapterTitle} lang={chapterLang} />}
        </p>
      </div>
      <div className="ml-auto flex items-center gap-1">
        <LanguagePicker value={lang} ui={ui} />
        <ReadingSettings ui={ui} sample={<span lang={titleLang}>{title}</span>} />
      </div>
    </header>
  );
}

/** One chapter as cards to swipe through. */
export function Feed({
  bookId,
  feed,
  sourceLang,
  chapter,
  cards,
  pictures,
  clipOf,
  find,
  onTapWord,
  onReading,
  waited = false,
  coming,
  end,
  ...header
}: HeaderProps & {
  bookId: string;
  /** The address of this feed. */
  feed: string;
  sourceLang: LanguageCode;
  chapter: Chapter;
  cards: Card[];
  /** Keyed by image block ID. */
  pictures: Record<string, Picture>;
  clipOf: (card: Card) => Clip | Promise<Clip>;
  /** The meaning of a tapped word, or how far finding it has got. */
  find: (word: TappedWord) => Lookup;
  /** Called on every tap on a word, so that its meaning can be loaded. */
  onTapWord: (word: TappedWord) => void;
  onReading?: (cardId: string) => void;
  /** The reader was watching the first cards being made. */
  waited?: boolean;
  /** Said on the shape of the next card, while more are being made. */
  coming?: ReactNode;
  /** What comes after the cards. */
  end: ReactNode;
}) {
  const { lang } = header;
  const { lang: ui, t } = uiText(lang);
  const { current, word, failed, toggle, togglePause, stop, dismiss } = usePlayer();
  const playing = current?.id;
  const main = useRef<HTMLElement>(null);
  /** The word whose meaning is open. */
  const [tapped, setTapped] = useState<TappedWord>();
  const keyboard = useWordCursor(main, toggleMeaning, () => setTapped(undefined));
  const { clear: clearCursor } = keyboard;
  const [shared, setShared] = useState<{ id: string; state: "drawing" | "copied" | "downloaded" | "failed" }>();
  /** The cards after these fade in, because the reader may be looking at where they appear. */
  const [atFirst] = useState(waited ? 0 : cards.length);

  async function share(card: Card, color: string) {
    const { id, headline, body, imageId } = card;
    const { title, titleLang, author, authorLang = titleLang } = header;
    setShared({ id, state: "drawing" });
    try {
      const picture = await drawCard({
        headline,
        body,
        lang,
        title: { text: title, lang: titleLang },
        author: author ? { text: author, lang: authorLang } : undefined,
        picture: imageId ? pictures[imageId] : undefined,
        color: color.replace("bg-", "--color-"),
      });
      const done = await sharePicture(picture, `burrow-${id}.png`, t.readingOnBurrow);
      setShared(done === "shared" ? undefined : { id, state: done });
    } catch {
      setShared({ id, state: "failed" });
    }
  }

  useWheelCards(main);

  /** The card shown because the one the reader was at isn't there in this language. */
  const standIn = useRef<string>(undefined);

  // Before the place is remembered, or the first card would take the place of the one the reader was at.
  const goToPlace = useEffectEvent(() => {
    const left = cardToShow();
    if (left) history.replaceState(history.state, "", `#${left}`);
    // Without one, the address may still name a card. A page shorter than this one lost its place in it.
    const place = left ?? decoded(location.hash.slice(1));
    const card = place && cardAt(cards, place)?.id;
    if (!card) return;
    standIn.current = card === place ? undefined : card;
    const show = () => document.getElementById(card)?.scrollIntoView({ behavior: "instant" });
    show();
    // The browser goes to where this page was when the reader left it, which can be another card.
    return requestAnimationFrame(show);
  });
  useLayoutEffect(() => {
    const frame = goToPlace();
    return () => cancelAnimationFrame(frame ?? 0);
  }, []);
  // Going back can also bring this page back just as it was left, without starting it again.
  useEffect(() => {
    const back = (event: PageTransitionEvent) => event.persisted && goToPlace();
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, []);

  // Remember the card in the middle of the screen. Cards can be taller than the screen.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const shown = entries.find((entry) => entry.isIntersecting);
        if (!shown) return;
        onReading?.(shown.target.id);
        // Until the reader goes on from it, their own place is kept for when they change the language back.
        if (shown.target.id === standIn.current) return;
        standIn.current = undefined;
        setPlace(bookId, `${feed}#${shown.target.id}`);
        // So that coming back leads here too, even if the cards have to be read from the device first.
        history.replaceState(history.state, "", `#${shown.target.id}`);
      },
      { rootMargin: "-50% 0px" },
    );
    main.current!.querySelectorAll("article").forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [bookId, feed, lang, cards.length, onReading]);

  // A card stops talking when the reader swipes past it.
  useEffect(() => (playing ? whenPast(playing, stop) : undefined), [playing, stop]);

  // The words on the card are no longer the ones being spoken, so listening again starts in the new language.
  useEffect(
    () => () => {
      dismiss();
      setTapped(undefined);
      clearCursor();
    },
    [lang, dismiss, clearCursor],
  );

  function tap(event: MouseEvent) {
    // Buttons and links do their own work, and selecting text isn't a tap.
    if ((event.target as Element).closest("a, button") || getSelection()?.isCollapsed === false) return;
    clearCursor();
    toggleMeaning(wordAt(event.clientX, event.clientY));
  }

  /** Opens the meaning of a word, or closes it if it is open. */
  function toggleMeaning(word: TappedWord | undefined) {
    const same = word && isSameWord(word, tapped);
    setTapped(same ? undefined : word);
    if (!word || same) return;
    onTapWord(word);
    if (current && !current.paused) togglePause();
  }

  function listen(card: Card) {
    setTapped(undefined);
    clearCursor();
    void toggle(card.id, () => clipOf(card));
  }

  const place = tapped && wordOnCard(cards, tapped, lang);
  const tappedCard = place?.card.id;
  useEffect(() => {
    if (!tappedCard) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTapped(undefined);
    };
    document.addEventListener("keydown", close);
    const stopWatching = whenPast(tappedCard, () => setTapped(undefined));
    return () => {
      document.removeEventListener("keydown", close);
      stopWatching?.();
    };
  }, [tappedCard]);

  /** Every word that is looked up goes into the reader's list, once its meaning is there. */
  const meaning = tapped && meaningIn(find(tapped));
  const keepWord = useEffectEvent(() => {
    if (!tapped || !meaning || !place) return;
    const { card, sentence } = place;
    const href = `${feed}#${card.id}`;
    // Without storage the reader still sees the meaning. It just isn't kept.
    saveWord({ bookId, word: tapped.text, wordLang: lang, lang, meaning, matchLang: sourceLang, sentence, href }).catch(() => {});
  });
  useEffect(() => keepWord(), [tapped, meaning]);

  const cardText = (card: Card, part: "headline" | "body", word: number) => (
    <CardText
      id={cardTextId(card.id, part)}
      text={card[part]}
      word={word}
      tapped={tapped}
      cursor={keyboard.cursor}
      cursorRef={keyboard.element}
    />
  );

  return (
    <>
      <main ref={main} data-feed data-free={tapped ? "" : undefined} lang={ui} onClick={tap} onKeyDown={keyboard.onKeyDown} className="peer">
        {cards.map((card, index) => {
          const picture = card.imageId ? pictures[card.imageId] : undefined;
          const image = chapter.blocks.find((block) => block.id === card.imageId);
          const isCurrent = playing === card.id;
          const isPlaying = isCurrent && !current?.paused;
          const spoken = isCurrent ? word : -1;
          const color = COLORS[index % COLORS.length]!;
          const sharing = shared?.id === card.id ? shared.state : undefined;
          const arrive = index >= atFirst ? "arrive" : "";
          const problem = failed?.id === card.id ? failed.problem : undefined;
          const headline = (
            <h2
              lang={lang}
              style={{ "--longest": longestWord(card.headline) } as CSSProperties}
              className={`fit-${headlineSize(card.headline, !!picture)} font-reading font-medium text-balance`}
            >
              {cardText(card, "headline", spoken)}
            </h2>
          );
          return (
            <article
              key={card.id}
              id={card.id}
              className="flex min-h-[calc(100svh-4.75rem)] snap-start flex-col md:grid md:grid-cols-2"
            >
              <div className={`flex flex-1 flex-col ${color}`}>
                {index === 0 && (
                  <>
                    <FeedHeader {...header} />
                    <WordKeysEntry keyboard={keyboard} label={t.wordKeys} />
                  </>
                )}
                {picture ? (
                  <div className={`relative mx-gutter my-3 min-h-48 flex-1 ${arrive}`}>
                    <LineArt
                      picture={picture}
                      alt={(image?.type === "img" && image.alt) || ""}
                      lang={sourceLang}
                      loading={index === 0 ? "eager" : "lazy"}
                      className="absolute inset-0 size-full object-contain"
                    />
                  </div>
                ) : (
                  <div className={`px-gutter py-5 md:my-auto md:px-12 ${arrive}`}>
                    <div className="@container">{headline}</div>
                  </div>
                )}
              </div>
              <div className={`flex flex-col bg-white px-gutter py-6 md:justify-center md:px-12 ${arrive}`}>
                {picture && (
                  <div className="@container mb-2 max-w-lg">{headline}</div>
                )}
                {/* The text goes on under the button. Long words in large letters need the whole width. */}
                <div className="flow-root max-w-lg">
                  <button
                    type="button"
                    aria-label={t.share}
                    title={t.share}
                    disabled={sharing === "drawing"}
                    onClick={() => share(card, color)}
                    className="press float-right -mt-2 -mr-3 ml-1 flex size-tap items-center justify-center disabled:text-muted"
                  >
                    <ShareIcon />
                  </button>
                  <p lang={lang} className="text-card wrap-break-word">
                    {cardText(card, "body", spoken - spokenWords(card.headline).length)}
                  </p>
                </div>
                <div className="mt-6 flex max-w-lg gap-2.5">
                  <LinkButton href={`${feed}/${card.id}`} className="flex-1">
                    {t.readPassage}
                  </LinkButton>
                  <OutlineButton className="min-w-27" onClick={() => listen(card)}>
                    {isPlaying ? <PauseIcon /> : <PlayIcon />}
                    {isPlaying ? t.pause : t.listen}
                  </OutlineButton>
                </div>
                <div role="status" className="mt-3 text-label empty:mt-0">
                  {isCurrent && current?.loading && t.preparingAudio}
                  {problem === "playback" && t.audioFailed}
                  {!isCurrent && !problem && sharing === "downloaded" && t.pictureSaved}
                  {!isCurrent && !problem && sharing === "copied" && `${t.pictureSaved} ${t.messageCopied}`}
                  {!isCurrent && !problem && sharing === "failed" && t.pictureFailed}
                  {problem && problem !== "playback" && <ProblemNote why={problem} what="audio" ui={ui} />}
                </div>
              </div>
            </article>
          );
        })}
        {coming ? (
          // With a new key the browser lets go of it, and stays with the card that takes its place.
          <div key={cards.length} data-coming className="snap-start [overflow-anchor:none]">
            <CardShape color={COLORS[cards.length % COLORS.length]!}>{coming}</CardShape>
          </div>
        ) : (
          // Room for the hint about the keys, which would cover the button.
          <footer
            className={`snap-end px-gutter pt-8 md:px-12 ${keyboard.cursor ? "pb-[calc(env(safe-area-inset-bottom)+6.5rem)]" : "pb-[calc(env(safe-area-inset-bottom)+2.5rem)]"}`}
          >
            {end}
          </footer>
        )}
      </main>
      {keyboard.cursor && !tapped && <WordKeysHint>{t.wordKeys}</WordKeysHint>}
      {tapped && (
        <div lang={ui}>
          <WordSheet
            word={tapped}
            wordLang={lang}
            matchLang={sourceLang}
            meaningLang={lang}
            found={find(tapped)}
            ui={ui}
            onRetry={() => onTapWord(tapped)}
            onClose={() => {
              setTapped(undefined);
              keyboard.focus();
            }}
          />
        </div>
      )}
    </>
  );
}

/** Watches a card, and says when most of it has left the screen. */
function whenPast(cardId: string, onPast: () => void) {
  const card = document.getElementById(cardId);
  if (!card) return;
  const observer = new IntersectionObserver(([entry]) => entry!.isIntersecting || onPast(), { threshold: 0.3 });
  observer.observe(card);
  return () => observer.disconnect();
}
