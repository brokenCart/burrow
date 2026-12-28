"use client";

import Link from "next/link";
import { Fragment, type MouseEvent, type ReactNode, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Picture } from "@/lib/alice";
import { getClip } from "@/lib/clips";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { savePassage, saveWord } from "@/lib/db";
import { decoded } from "@/lib/decoded";
import { speechParts } from "@/lib/chapter-speech";
import { isSameWord, sentenceAt, type Side, type TappedWord, wordAt } from "@/lib/page-text";
import { pieces, readingUnits } from "@/lib/reading";
import { smoothly } from "@/lib/smoothly";
import { MAX_SPOKEN } from "@/lib/spoken";
import { openedPassage, setPlace, setStored, useStored } from "@/lib/stored";
import type { Block, Card, Sentence, Translation } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { setLanguage, useLanguage } from "@/lib/use-language";
import { useChapterPlayer } from "@/lib/use-chapter-player";
import { usePlayer } from "@/lib/use-player";
import { useSelectedText } from "@/lib/use-selected-text";
import { useWordCursor } from "@/lib/use-word-cursor";
import { goBack } from "@/lib/way-back";
import { ChapterBar } from "./chapter-bar";
import { BackIcon, PauseIcon, PlayIcon } from "./icons";
import { LanguagePicker } from "./language-picker";
import { LineArt } from "./line-art";
import { ListenSheet } from "./listen-sheet";
import { ReadingProgress } from "./reading-progress";
import { ReadingSettings, Setting } from "./reading-settings";
import { type Done, SelectionBar } from "./selection-bar";
import { SelectionLayer } from "./selection-layer";
import { Soft } from "./soft";
import { WordKeysEntry, WordKeysHint } from "./word-keys";
import { type Lookup, meaningIn, WordSheet } from "./word-sheet";

const VIEWS = ["translation", "both", "original"] as const;
type View = (typeof VIEWS)[number];
const VIEW_KEY = "burrow-view";
/** Room for the controls along the bottom while a chapter is read aloud. */
const BAR = 104;

/** The text behind one card, or a whole chapter, in the reader's language, the author's, or both. */
export function Passage({
  bookId,
  feed,
  number,
  chapterTitle,
  titleLang,
  card,
  cards,
  more = false,
  made = 1,
  book,
  end,
  sourceLang,
  lang,
  meaningLang = lang,
  blocks,
  translations,
  pictures,
  find,
  onTapWord,
  onReading,
}: {
  bookId: string;
  /** The address of the cards. */
  feed: string;
  number?: number;
  chapterTitle: string;
  titleLang: string;
  /** The card whose text this is. Left out for a whole chapter. */
  card?: Pick<Card, "id" | "sentenceIds">;
  /** The cards that cover the text. */
  cards: Pick<Card, "id" | "sentenceIds">[];
  /** The rest of the chapter is on its way. */
  more?: boolean;
  /** How much of the chapter the text is so far, up to 1. */
  made?: number;
  /** What the book is called. */
  book: string;
  /** What comes after the text. */
  end: ReactNode;
  sourceLang: LanguageCode;
  lang: LanguageCode;
  /** The language that words are explained in, if it isn't that of the text. */
  meaningLang?: LanguageCode;
  blocks: Block[];
  translations: Pick<Translation, "sentenceId" | "text">[];
  pictures: Record<string, Picture>;
  /** The meaning of a tapped word, or how far finding it has got. */
  find: (word: TappedWord) => Lookup;
  /** Called on every tap on a word, so that its meaning can be loaded. */
  onTapWord: (word: TappedWord) => void;
  /** Called with the card that covers what is being read. */
  onReading?: (cardId: string) => void;
}) {
  const { lang: ui, t } = uiText(useLanguage());
  /** The book is already in the reader's language, so there is only one text to show. */
  const oneText = lang === sourceLang;
  const savedView = useStored(VIEW_KEY);
  const view = oneText ? "original" : (VIEWS.find((name) => name === savedView) ?? "both");
  const [tapped, setTapped] = useState<TappedWord>();
  const [done, setDone] = useState<Done>();
  const header = useRef<HTMLElement>(null);
  const article = useRef<HTMLElement>(null);
  const { selected, dragging, clear, isOurs, handles } = useSelectedText(article);
  const player = usePlayer();
  const keyboard = useWordCursor(article, toggleMeaning, () => setTapped(undefined));
  const [tooLong, setTooLong] = useState(false);

  /** The paragraphs after these fade in as they are made. */
  const [atFirst] = useState(blocks.length);
  const translated = new Map(translations.map((item) => [item.sentenceId, item.text]));

  const [cardId, setCardId] = useState(card?.id);
  /** The address of this page, without a place in it. */
  const page = `${feed}/${card?.id ?? "read"}`;

  // The page is built in Hindi, and a reader's own book opens late, so the browser can't find the place itself.
  /** The reader's place isn't made yet in this language, so they are at another one until they go on from there. */
  const isTooFar = useRef(false);
  const standIn = useRef<string>(undefined);
  const goToPlace = useEffectEvent(() => {
    // The header has one row or two, and is taller under a camera. With a wrong height, the place
    // kept next would be a sentence before this one, and the reader would lose a bit each time.
    article.current!.style.setProperty("--place-top", `${header.current!.offsetHeight + 8}px`);
    const id = decoded(location.hash.slice(1));
    isTooFar.current = false;
    if (!id) return;
    const start = document.getElementById(id);
    if (start) start.scrollIntoView({ behavior: "instant" });
    // That far isn't made yet in this language. This is the nearest there is.
    else if (!card && /-s\d+$/.test(id)) {
      article.current!.lastElementChild?.scrollIntoView({ block: "end", behavior: "instant" });
      isTooFar.current = true;
    }
  });
  /** Until then, the page is still opening. */
  const isPlaceKept = useRef(false);
  // The view that the reader chose last time comes just after the page, and moves the text.
  useLayoutEffect(() => {
    if (!isPlaceKept.current) goToPlace();
  }, [view]);

  /** Keeps the sentence at the top of the screen as the reader's place, here and in the address. */
  const keepPlace = useEffectEvent(() => {
    isPlaceKept.current = true;
    const at = sentenceAt(article.current!, header.current!.getBoundingClientRect().bottom);
    if (!at) return;
    const covering = cards.find(({ sentenceIds }) => sentenceIds.includes(at));
    if (covering) {
      setCardId(covering.id);
      onReading?.(covering.id);
    }
    if (isTooFar.current) {
      standIn.current ??= at;
      // Their own place is kept for when they change the language back.
      if (at === standIn.current) return;
      isTooFar.current = false;
    }
    // A chapter opened in the original stays in it, because there may be nothing in the reader's language yet.
    setPlace(bookId, `${page}${!card && oneText && lang !== ui ? `?in=${lang}` : ""}#${at}`);
    if (card) openedPassage(bookId, card.id);
    // So that opening the page again leads here too. With its own state, Next.js takes no notice.
    history.replaceState(history.state, "", `#${at}`);
  });
  useEffect(() => {
    let timer = setTimeout(() => keepPlace(), 0);
    const moved = () => {
      clearTimeout(timer);
      timer = setTimeout(() => keepPlace(), 200);
    };
    addEventListener("scroll", moved, { passive: true });
    return () => {
      clearTimeout(timer);
      removeEventListener("scroll", moved);
    };
  }, []);

  /** The paragraph at the top of the screen, and how far through it the reader is. */
  function readingPosition() {
    const top = header.current!.getBoundingClientRect().bottom;
    for (const element of article.current!.querySelectorAll<HTMLElement>("section[id]")) {
      const box = element.getBoundingClientRect();
      if (box.bottom > top) return { element, top, through: (top - box.top) / box.height, gap: top - box.top };
    }
  }

  /** Makes a change that moves the text, without losing the reader's place. */
  function keepingPlace(change: () => void) {
    const place = readingPosition();
    flushSync(change);
    // At the very top there is no place to keep.
    if (!place || window.scrollY === 0) return;
    const box = place.element.getBoundingClientRect();
    // A paragraph that starts below the header stays as far below it.
    const through = place.through > 0 ? place.through * box.height : place.gap;
    window.scrollBy({ top: box.top + through - place.top, behavior: "instant" });
  }

  const show = (next: View) => {
    if ((next === "original") !== (view === "original")) chapter.player.stop();
    smoothly(() =>
      keepingPlace(() => {
        clear();
        setTapped(undefined);
        keyboard.clear();
        setStored(VIEW_KEY, next);
      }),
    );
  };

  /** The page opens again in the new language, at the sentence in the address. */
  function changeLanguage(next: LanguageCode) {
    // The language of a saved passage counts only until the reader picks another.
    history.replaceState(null, "", `${location.pathname}${location.hash}`);
    setLanguage(next);
  }

  function tap(event: MouseEvent) {
    // The tap that puts a selection away does nothing else.
    if (isOurs() || getSelection()?.isCollapsed === false) return;
    keyboard.clear();
    toggleMeaning(wordAt(event.clientX, event.clientY));
  }

  /** Opens the meaning of a word, or closes it if it is open. */
  function toggleMeaning(word: TappedWord | undefined) {
    const same = word && isSameWord(word, tapped);
    setTapped(same ? undefined : word);
    if (word && !same) onTapWord(word);
    setTooLong(false);
    if (word || chapter.failed) chapter.player.pause();
    if (!player.current?.loading) player.dismiss();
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
    setTimeout(() => setDone(undefined), 1500);
  }

  const textOf = (id: string, side: Side) =>
    (side === "translation" ? translated.get(id) : sentences.get(id)?.text) ?? "";
  const join = (ids: string[], side: Side) => ids.map((id) => textOf(id, side)).join(" ");

  const wordLang = tapped?.side === "original" ? sourceLang : lang;
  const matchLang = tapped?.side === "original" ? meaningLang : sourceLang;

  /** Every word that is looked up goes into the reader's list, once its meaning is there. */
  const meaning = tapped && meaningIn(find(tapped));
  const keepWord = useEffectEvent(() => {
    if (!tapped || !meaning) return;
    const { sentenceId, side, text: word } = tapped;
    const sentence = textOf(sentenceId, side);
    const href = `${page}?in=${lang}#${sentenceId}`;
    // Without storage the reader still sees the meaning. It just isn't kept.
    saveWord({ bookId, word, wordLang, lang: meaningLang, meaning, matchLang, sentence, href }).catch(() => {});
  });
  useEffect(() => keepWord(), [tapped, meaning]);

  /** The side that is read aloud, and the recordings it is cut into. The last one waits until it can't grow any more. */
  const spokenSide: Side = view === "original" ? "original" : "translation";
  const parts = speechParts([...sentences.keys()].map((id) => ({ id, text: textOf(id, spokenSide) })), MAX_SPOKEN);
  const chapter = useChapterPlayer(
    {
      parts: more ? parts.slice(0, -1) : parts,
      more,
      load: (text) => getClip(text, spokenSide === "translation" ? lang : sourceLang, false),
    },
    [number && t.chapter(number), chapterTitle].filter(Boolean).join(": "),
    book,
  );
  const spoken = chapter.playing && chapter.sentenceId;

  function listenToChapter() {
    if (chapter.playing) return chapter.player.toggle();
    const from = sentenceAt(article.current!, header.current!.getBoundingClientRect().bottom);
    if (!from) return;
    clear();
    setTapped(undefined);
    player.dismiss();
    chapter.player.start(from);
  }

  /** Follows the reading, unless the reader has scrolled away from it. */
  const lastSpoken = useRef<HTMLElement>(null);
  const followSpoken = useEffectEvent(() => {
    const at = spoken ? article.current!.querySelector<HTMLElement>(`[data-sentence="${spoken}"][data-side="${spokenSide}"]`) : null;
    const before = lastSpoken.current?.getBoundingClientRect();
    lastSpoken.current = at;
    if (!at) return;
    const covering = cards.find(({ sentenceIds }) => sentenceIds.includes(spoken!));
    // Nothing scrolls while the phone is locked, but more of the chapter still has to be made in time.
    if (covering) onReading?.(covering.id);
    const [top, bottom] = [header.current!.getBoundingClientRect().bottom, innerHeight - BAR];
    const box = at.getBoundingClientRect();
    if (before && (before.bottom < top || before.top > innerHeight)) return;
    if (box.top >= top && box.bottom <= bottom) return;
    const still = document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches;
    at.scrollIntoView({ behavior: still ? "instant" : "smooth" });
  });
  useEffect(() => followSpoken(), [spoken]);

  const selectedText = () =>
    selected?.parts.map(({ sentenceId, start, end }) => textOf(sentenceId, selected.side).slice(start, end)).join(" ") ?? "";

  /** The keyboard copies what is highlighted, which is one language even if the browser's selection crosses both. */
  const copyKeys = useEffectEvent((event: ClipboardEvent) => {
    event.preventDefault();
    event.clipboardData?.setData("text/plain", selectedText());
  });
  const hasSelection = selected !== undefined;
  useEffect(() => {
    if (!hasSelection) return;
    const copied = (event: ClipboardEvent) => copyKeys(event);
    document.addEventListener("copy", copied);
    return () => document.removeEventListener("copy", copied);
  }, [hasSelection]);

  function listen() {
    if (!selected) return;
    const { side } = selected;
    const text = selectedText();
    setTapped(undefined);
    setTooLong(text.length > MAX_SPOKEN);
    chapter.player.pause();
    if (text.length > MAX_SPOKEN) return player.dismiss();
    player.toggle(text, () => getClip(text, side === "translation" ? lang : sourceLang, false));
  }

  async function save() {
    if (!selected) return;
    const ids = selected.parts.map((part) => part.sentenceId);
    try {
      await savePassage({
        bookId,
        sentenceIds: ids,
        lang,
        text: join(ids, oneText ? "original" : "translation"),
        sourceLang,
        original: join(ids, "original"),
        href: `${page}?in=${lang}#${ids[0]}`,
      });
      finish("saved");
    } catch {
      finish("saveFailed");
    }
  }

  async function copy() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selectedText());
      finish("copied");
    } catch {
      finish("copyFailed");
    }
  }

  const sentence = ({ id, ...rest }: Sentence, side: Side) => {
    const here = (word: TappedWord | undefined) => (word?.sentenceId === id && word.side === side ? word : undefined);
    const open = selected ? undefined : here(tapped);
    const cursor = here(keyboard.cursor);
    // They are the same word, unless only one of them is here.
    const marked = open ?? cursor;
    return (
      <Fragment key={id}>
        <span
          // Both languages can be on the page, and only one of them can have the ID.
          id={side === "translation" || view === "original" ? id : undefined}
          data-sentence={id}
          data-side={side}
          className={`scroll-mt-(--place-top,8rem) ${spoken === id && side === spokenSide ? "read-aloud" : ""}`}
        >
          {pieces(rest, marked && [marked.start, marked.end]).map((piece, i) => {
            let content: ReactNode = piece.marked && open ? <mark className="tapped">{piece.text}</mark> : piece.text;
            if (piece.marked && cursor) {
              content = (
                <span
                  ref={keyboard.element}
                  data-cursor
                  role="button"
                  tabIndex={0}
                  aria-expanded={!!open}
                >
                  {content}
                </span>
              );
            }
            return (
              <Fragment key={i}>
                {piece.emphasised ? <em>{content}</em> : content}
                {piece.endsLine && <br />}
              </Fragment>
            );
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

  const views: { value: View; label: string; lang: string }[] = [
    { value: "translation", label: LANGUAGES[lang].name, lang },
    { value: "both", label: t.both, lang: ui },
    { value: "original", label: LANGUAGES[sourceLang].name, lang: sourceLang },
  ];

  return (
    <main lang={ui} className="mx-auto max-w-2xl">
      {/* An open list goes over the bar at the bottom of the screen, which is z-20. */}
      <header ref={header} className="sticky top-0 z-10 has-[[role=listbox]]:z-30 bg-white px-gutter pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className={oneText ? "border-b-[1.5px] border-rule" : ""}>
          <div className="-ml-3.5 flex items-center">
            <Link
              href={cardId ? `${feed}#${cardId}` : feed}
              replace
              onClick={goBack}
              aria-label={t.toCard}
              className="press flex size-tap shrink-0 items-center justify-center"
            >
              <BackIcon />
            </Link>
            <h1 className="flex-1 truncate pt-1 text-title font-semibold">
              {number && t.chapter(number)}
              {number && chapterTitle && ": "}
              <Soft text={chapterTitle} lang={titleLang} />
            </h1>
            <button
              type="button"
              aria-label={!chapter.playing ? (card ? t.listen : t.listenChapter) : chapter.playing.paused ? t.listen : t.pause}
              onClick={listenToChapter}
              className="press flex size-tap shrink-0 items-center justify-center"
            >
              {chapter.playing && !chapter.playing.paused ? <PauseIcon /> : <PlayIcon />}
            </button>
            <ReadingSettings ui={ui} keepPlace={keepingPlace}>
              <Setting label={t.language}>
                <LanguagePicker value={lang} ui={ui} onPick={changeLanguage} />
              </Setting>
            </ReadingSettings>
          </div>
        </div>
        <fieldset hidden={oneText} className="flex gap-6 border-b-[1.5px] border-rule">
          <legend className="sr-only">{t.view}</legend>
          {views.map((option) => (
            <label
              key={option.value}
              lang={option.lang}
              className="relative -mb-[1.5px] flex min-h-12 cursor-pointer items-center justify-center border-b-[2.5px] border-transparent hover:not-has-checked:border-rule has-checked:border-card-red has-checked:font-semibold has-focus-visible:outline-3 has-focus-visible:outline-handle"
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
        {!card && <ReadingProgress article={article} made={made} />}
      </header>

      <article
        ref={article}
        data-passage
        onClick={tap}
        onKeyDown={keyboard.onKeyDown}
        className="peer relative isolate flex pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none] flex-col gap-8 px-gutter pt-5 pb-12 wrap-break-word"
      >
        <WordKeysEntry keyboard={keyboard} label={t.wordKeys} />
        {blocks.map((block, index) => {
          const arrive = index >= atFirst ? "arrive" : "";
          if (block.type === "img") {
            const picture = pictures[block.id];
            return (
              picture && (
                <div key={block.id} className={`${arrive} mx-auto w-3/5 ${picture.inColor ? "" : "line-art"}`}>
                  <LineArt picture={picture} alt={block.alt ?? ""} lang={sourceLang} className="h-auto w-full" />
                </div>
              )
            );
          }
          return (
            <section key={block.id} id={block.id} className={`${arrive} flex scroll-mt-(--place-top,8rem) flex-col gap-8`}>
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
          <SelectionLayer root={article} selected={selected} handles={handles}>
            {(at) =>
              !dragging && <SelectionBar ui={ui} at={at} done={done} onListen={listen} onSave={save} onCopy={copy} />
            }
          </SelectionLayer>
        )}
      </article>
      {keyboard.cursor && !tapped && !selected && <WordKeysHint>{t.wordKeys}</WordKeysHint>}
      <footer className={`px-gutter pb-[calc(env(safe-area-inset-bottom)+2.5rem)] ${tapped || chapter.playing || chapter.failed ? "mb-[calc(10rem*var(--text-scale,1))]" : keyboard.cursor ? "mb-16" : ""}`}>
        {end}
      </footer>
      {tapped && !selected && (
        <WordSheet
          word={tapped}
          wordLang={wordLang}
          matchLang={matchLang}
          meaningLang={meaningLang}
          found={find(tapped)}
          ui={ui}
          onRetry={() => onTapWord(tapped)}
          onClose={() => {
            setTapped(undefined);
            keyboard.focus();
          }}
        />
      )}
      {!tapped && !player.current && !player.failed && !tooLong && <ChapterBar chapter={chapter} ui={ui} />}
      <ListenSheet
        player={player}
        tooLong={tooLong}
        ui={ui}
        onClose={() => {
          setTooLong(false);
          player.dismiss();
        }}
      />
    </main>
  );
}
