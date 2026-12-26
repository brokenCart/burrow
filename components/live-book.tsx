"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getClip } from "@/lib/clips";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { LIMITS } from "@/lib/config/limits";
import { ALICE } from "@/lib/alice-book";
import { chapterNames, isSameTitle } from "@/lib/chapter-names";
import { getChapter } from "@/lib/db";
import { cardsToRead, isComplete } from "@/lib/make-chapter";
import { cardPassage } from "@/lib/reading";
import { cardSpeech } from "@/lib/spoken";
import { pickImages } from "@/lib/cards";
import type { Book, Card, Chapter, Translation } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { useBook, useMadeChapter, usePictures, useProgress } from "@/lib/use-book";
import { useLanguage } from "@/lib/use-language";
import { useLiveMeanings } from "@/lib/use-live-meanings";
import { placeKey, useStored } from "@/lib/stored";
import { useTitle } from "@/lib/use-title";
import { LinkButton } from "./button";
import { ChapterEnd } from "./chapter-end";
import { COLORS, Feed, FeedHeader } from "./feed";
import { BackIcon, PartlyIcon, ReadyIcon } from "./icons";
import { LanguagePicker } from "./language-picker";
import { Missing, Opening } from "./message";
import { Passage } from "./passage";
import { ProblemNote } from "./problem-note";

/**
 * What to call a book on screen. Alice's names are translated. A reader's own
 * book keeps the names it came with.
 */
function namesOf(book: Book, lang: LanguageCode) {
  const { title, author, chapters } =
    book.id === ALICE.id ? uiText(lang).t.alice : { ...book, chapters: book.chapters.map((c) => c.title) };
  // A story with no chapters has nothing to number.
  const names = isOneStory(book) ? [{ title: chapters[0] || title }] : chapterNames(chapters);
  return { title, author, chapters: names, lang: book.id === ALICE.id ? lang : book.sourceLang };
}

/** Only the first chapter of Alice is here so far, but it is not the whole book. */
const isOneStory = (book: Book) => book.id !== ALICE.id && book.chapters.length === 1;

/** The chapters of a book. A book that is one story opens straight away. */
export function BookPage({ bookId }: { bookId: string }) {
  const book = useBook(bookId);
  const wanted = useLanguage();
  const { lang: ui, t } = uiText(wanted);
  const progress = useProgress(book, wanted);
  const place = useStored(placeKey(bookId));
  const names = book ? namesOf(book, wanted) : undefined;
  useTitle(names?.title);
  const router = useRouter();
  const only = book && isOneStory(book) ? (place ?? `/book/${bookId}/${book.chapters[0]!.id}`) : undefined;
  useEffect(() => {
    if (only) router.replace(only);
  }, [only, router]);
  if (book === undefined || only) return <Opening />;
  if (!book || !names) return <Missing />;
  return (
    <main lang={ui} className="mx-auto max-w-2xl pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
      <header className="flex flex-wrap items-start justify-between pr-gutter pl-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <Link href="/" aria-label={t.toLibrary} className="flex size-tap shrink-0 items-center justify-center">
          <BackIcon />
        </Link>
        <span className="flex-1" />
        <LanguagePicker value={wanted} ui={ui} />
      </header>
      <div className="px-gutter pt-4">
        <h1 lang={names.lang} className="font-reading text-headline font-medium text-balance">
          {names.title}
        </h1>
        {names.author && <p lang={names.lang} className="mt-1.5">{names.author}</p>}
        {place && (
          <LinkButton href={place} className="mt-5 w-full">
            {t.resume}
          </LinkButton>
        )}
        <h2 className="mt-8 text-title font-semibold">{t.chapterList}</h2>
        <p className="mt-1 text-label text-muted">{t.chapterNote(LIMITS.perDay.chapters)}</p>
        <ol className="mt-3 divide-y divide-rule border-y border-rule">
          {names.chapters.map(({ number, title }, index) => {
            const { id } = book.chapters[index]!;
            const made = progress[id] ?? "none";
            // Chapters with cards stand out from the ones that still have to be made.
            const weight = made === "none" ? "" : "font-semibold";
            const heading = title && (
              <span lang={names.lang} className={`min-w-0 break-words ${weight}`}>
                {title}
              </span>
            );
            return (
              <li key={id}>
                <Link href={`/book/${bookId}/${id}`} className="flex min-h-14 flex-col justify-center py-3 hover:bg-ink/5">
                  <span className="flex items-baseline justify-between gap-4">
                    {number ? <span className={title ? "text-label text-muted" : weight}>{t.chapter(number)}</span> : heading}
                    {made !== "none" && (
                      <span className="flex shrink-0 items-baseline gap-1.5 text-label font-semibold text-handle [&>svg]:-mt-1 [&>svg]:self-center">
                        {made === "ready" ? <ReadyIcon /> : <PartlyIcon />}
                        {made === "ready" ? t.chapterReady : t.chapterPartly}
                      </span>
                    )}
                  </span>
                  {number && heading}
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </main>
  );
}

/** Finds the book and the chapter, and shows why if they aren't there. */
function useOpened(bookId: string, chapterId: string) {
  const book = useBook(bookId);
  const index = book?.chapters.findIndex((chapter) => chapter.id === chapterId) ?? -1;
  return book === undefined ? undefined : book && index >= 0 ? { book, chapter: book.chapters[index]!, index } : null;
}

export function LiveFeedPage({ bookId, chapterId }: { bookId: string; chapterId: string }) {
  const opened = useOpened(bookId, chapterId);
  if (opened === undefined) return <Opening />;
  if (opened === null) return <Missing />;
  if (bookId === ALICE.id) return <ReadyAlice chapterId={chapterId} />;
  return <LiveFeed {...opened} />;
}

/** Alice ships with the app in every language, so nobody needs to sign in for it or wait. */
function ReadyAlice({ chapterId }: { chapterId: string }) {
  const router = useRouter();
  useEffect(() => router.replace(`/alice/${chapterId}${location.hash}`), [router, chapterId]);
  return <Opening />;
}

function LiveFeed({ book, chapter, index }: { book: Book; chapter: Chapter; index: number }) {
  const lang = useLanguage();
  const { lang: ui, t } = uiText(lang);
  const [reading, setReading] = useState<string>();
  const { cards, complete, working, problem, retry } = useMadeChapter(book, chapter, lang, reading);
  const pictures = usePictures(book.id, chapter);

  // The cards weren't there when the browser looked for the one in the address.
  const restored = useRef(false);
  const hasCards = !!cards?.length;
  useLayoutEffect(() => {
    if (!hasCards || restored.current) return;
    restored.current = true;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, [hasCards]);

  const next = book.chapters[index + 1];
  const names = namesOf(book, lang);
  const name = names.chapters[index]!;
  useTitle(names.title);
  const header = {
    title: names.title,
    author: names.author,
    titleLang: names.lang,
    number: name.number,
    chapterTitle: isSameTitle(name.title, names.title) ? undefined : name.title,
    lang,
    back: isOneStory(book) ? "/" : `/book/${book.id}`,
  };
  const note = problem && <ProblemNote why={problem} what="chapter" ui={ui} onRetry={retry} />;

  if (!hasCards) {
    return (
      <main lang={ui} className={`flex min-h-svh flex-col ${COLORS[0]}`}>
        <FeedHeader {...header} />
        <div role="status" className="my-auto px-gutter py-10 text-title md:px-12">
          {note ?? (working ? <Working>{t.firstCards}</Working> : t.opening)}
        </div>
      </main>
    );
  }
  return (
    <Feed
      {...header}
      bookId={book.id}
      feed={`/book/${book.id}/${chapter.id}`}
      sourceLang={book.sourceLang}
      chapter={chapter}
      cards={cards}
      pictures={pictures}
      clipOf={(card) => getClip(cardSpeech(card), lang, true)}
      onReading={setReading}
      end={
        complete ? (
          <ChapterEnd
            ui={ui}
            number={name.number}
            next={next ? `/book/${book.id}/${next.id}` : "none"}
          />
        ) : (
          <div role="status">{note ?? <Working>{t.moreCards}</Working>}</div>
        )
      }
    />
  );
}

/** Making cards takes a while, so a moving line shows that it hasn't stopped. */
function Working({ children }: { children: string }) {
  return (
    <>
      <p>{children}</p>
      <div aria-hidden className="working mt-4 h-1 max-w-48" />
    </>
  );
}

export function LivePassagePage({ bookId, chapterId, cardId }: { bookId: string; chapterId: string; cardId: string }) {
  const opened = useOpened(bookId, chapterId);
  const wanted = useLanguage();
  // Saved sentences remember their language, which may not be the one in use now.
  const saved = useSearchParams().get("in");
  const lang = saved && saved in LANGUAGES ? (saved as LanguageCode) : wanted;
  const [made, setMade] = useState<{ lang: LanguageCode; cards: Card[]; translations: Translation[]; complete: boolean }>();
  const chapter = opened?.chapter;

  useEffect(() => {
    if (!chapter) return;
    let current = true;
    getChapter(bookId, chapterId, lang)
      .catch(() => undefined)
      .then((result = { cards: [], translations: [] }) => {
        if (current) setMade({ lang, ...result, complete: isComplete(chapter, result) });
      });
    return () => void (current = false);
  }, [bookId, chapterId, lang, chapter]);

  if (opened === null) return <Missing />;
  if (!opened || made?.lang !== lang) return <Opening />;
  const cards = pickImages(opened.chapter, cardsToRead(opened.chapter, made.cards));
  const at = cards.findIndex((card) => card.id === cardId);
  if (at < 0) return <Missing href={`/book/${bookId}`} />;
  return (
    <LivePassage
      {...opened}
      key={`${lang} ${cardId}`}
      lang={lang}
      card={cards[at]!}
      nextCardId={cards[at + 1]?.id}
      complete={made.complete}
      translations={made.translations}
    />
  );
}

function LivePassage({
  book,
  chapter,
  index,
  lang,
  card,
  nextCardId,
  complete,
  translations,
}: {
  book: Book;
  chapter: Chapter;
  index: number;
  lang: LanguageCode;
  card: Card;
  nextCardId?: string;
  complete: boolean;
  translations: Translation[];
}) {
  const { lang: ui, t } = uiText(useLanguage());
  const pictures = usePictures(book.id, chapter);
  const sourceLang = book.sourceLang as LanguageCode;
  const blocks = cardPassage(chapter.blocks, card);
  const textOf = useCallback(
    (id: string) => ({
      original: chapter.blocks.flatMap((b) => (b.type === "p" ? b.sentences : [])).find((s) => s.id === id)?.text ?? "",
      translation: translations.find((item) => item.sentenceId === id)?.text ?? "",
    }),
    [chapter, translations],
  );
  const { find, load } = useLiveMeanings({ ...book, sourceLang }, lang, textOf);
  const feed = `/book/${book.id}/${chapter.id}`;
  const next = book.chapters[index + 1];
  const names = namesOf(book, lang);
  const name = names.chapters[index]!;
  useTitle(card.headline);

  // The text wasn't there when the browser looked for the paragraph in the address.
  useLayoutEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, []);

  return (
    <Passage
      bookId={book.id}
      feed={feed}
      href={`${feed}/${card.id}?in=${lang}`}
      number={name.number}
      chapterTitle={name.title}
      titleLang={names.lang}
      card={card}
      nextCardId={nextCardId}
      sourceLang={sourceLang}
      lang={lang}
      blocks={blocks}
      translations={translations}
      pictures={pictures}
      find={find}
      onTapWord={load}
      end={
        complete ? (
          <ChapterEnd
            ui={ui}
            number={name.number}
            next={next ? `/book/${book.id}/${next.id}` : book.id === ALICE.id ? "later" : "none"}
          />
        ) : (
          <LinkButton href={`${feed}#${card.id}`} replace className="w-full">
            {t.toCard}
          </LinkButton>
        )
      }
    />
  );
}
