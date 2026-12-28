"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type CSSProperties, Fragment, type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getClip } from "@/lib/clips";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { LIMITS } from "@/lib/config/limits";
import { ALICE } from "@/lib/alice-book";
import { wordOnCard } from "@/lib/card-words";
import { headlineSize, longestWord } from "@/lib/headline";
import { type Problem, problemOf } from "@/lib/live";
import { originalAddress, sentencesOf } from "@/lib/make-chapter";
import { readChapter } from "@/lib/read-chapter";
import { cardPassage, textSoFar } from "@/lib/reading";
import { cardSpeech } from "@/lib/spoken";
import type { TappedWord } from "@/lib/page-text";
import type { Book, Chapter } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { useBook, useMadeChapter, usePictures, useProgress } from "@/lib/use-book";
import { useLanguage } from "@/lib/use-language";
import { useLiveMeanings } from "@/lib/use-live-meanings";
import { isOneStory, type Names, useNames } from "@/lib/use-names";
import { placeKey, useFinished, useStored } from "@/lib/stored";
import { useTitle } from "@/lib/use-title";
import { useUnlimited } from "@/lib/use-unlimited";
import { goBack } from "@/lib/way-back";
import { LinkButton } from "./button";
import { ChapterEnd } from "./chapter-end";
import { COLORS, Feed, FeedHeader } from "./feed";
import { BackIcon, FinishedIcon, PartlyIcon, ReadyIcon } from "./icons";
import { LanguagePicker } from "./language-picker";
import { Missing } from "./message";
import { Passage } from "./passage";
import { PassageEnd } from "./passage-end";
import { ProblemNote } from "./problem-note";
import { ReadingSettings } from "./reading-settings";
import { CardShape, CardsSkeleton, ListSkeleton, ParagraphShape, TextSkeleton } from "./skeleton";
import { Soft } from "./soft";

type Listed = Names["chapters"][number] & { index: number };

/** The chapters in the order of the book, with a new group wherever a part begins or ends. */
function partsOf(chapters: Names["chapters"]) {
  const groups: { part: Listed["part"]; chapters: Listed[] }[] = [];
  chapters.forEach((chapter, index) => {
    if (!index || chapters[index - 1]!.part?.text !== chapter.part?.text) groups.push({ part: chapter.part, chapters: [] });
    groups.at(-1)!.chapters.push({ ...chapter, index });
  });
  return groups;
}

/** The chapters of a book. A book that is one story opens straight away. */
export function BookPage({ bookId }: { bookId: string }) {
  const book = useBook(bookId);
  const wanted = useLanguage();
  const { lang: ui, t } = uiText(wanted);
  const progress = useProgress(book, wanted);
  const place = useStored(placeKey(bookId));
  const finished = useFinished(bookId);
  const names = useNames(book, wanted);
  const unlimited = useUnlimited();
  useTitle(names?.title.text);
  const router = useRouter();
  const only = book && isOneStory(book) ? (place ?? `/book/${bookId}/${book.chapters[0]!.id}`) : undefined;
  useEffect(() => {
    if (only) router.replace(only);
  }, [only, router]);
  if (book === null) return <Missing />;
  if (!book || !names || only) return <ListSkeleton />;
  return (
    <main lang={ui} className="mx-auto max-w-2xl pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
      <header className="relative z-10 flex flex-wrap items-start justify-between pr-gutter pl-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <Link href="/" onClick={goBack} aria-label={t.toLibrary} className="press flex size-tap shrink-0 items-center justify-center">
          <BackIcon />
        </Link>
        <span className="flex-1" />
        <div className="flex items-center gap-1">
          <LanguagePicker value={wanted} ui={ui} />
          <ReadingSettings ui={ui} sample={<span lang={names.title.lang}>{names.title.text}</span>} />
        </div>
      </header>
      {/* In another language the names change at once, together with the page. */}
      <div key={wanted} className="px-gutter pt-4">
        <Soft as="h1" {...names.title} className="font-reading text-headline font-medium text-balance" />
        {names.author && <Soft as="p" {...names.author} className="mt-1.5" />}
        {finished.length > 0 && (
          <p className="mt-1.5 text-muted">{t.chaptersFinished(finished.length, book.chapters.length)}</p>
        )}
        {place && (
          <LinkButton href={place} className="mt-5 w-full">
            {t.resume}
          </LinkButton>
        )}
        <h2 className="mt-8 text-section font-semibold">{t.chapterList}</h2>
        {!unlimited && <p className="mt-1 text-label text-muted">{t.chapterNote(LIMITS.perDay.chapters)}</p>}
        {partsOf(names.chapters).map(({ part, chapters }) => (
          <Fragment key={chapters[0]!.index}>
            {part && <Soft as="h3" {...part} className="mt-8 text-title font-semibold text-balance" />}
            <ol className="mt-3 divide-y divide-rule border-y border-rule">
              {chapters.map(({ index, number, title, lang }) => {
                const { id } = book.chapters[index]!;
                const made = progress[id] ?? "none";
                const isFinished = finished.includes(id);
                // Chapters with cards stand out from the ones that still have to be made.
                const weight = made === "none" ? "" : "font-semibold";
                const heading = title && <Soft text={title} lang={lang} className={`min-w-0 break-words ${weight}`} />;
                return (
                  <li key={id}>
                    <Link href={`/book/${bookId}/${id}`} className="press -mx-3 flex min-h-14 flex-col justify-center px-3 py-3">
                      <span className="flex items-baseline justify-between gap-4">
                        {number ? <span className={title ? "text-label text-muted" : weight}>{t.chapter(number)}</span> : heading}
                        {(isFinished || made !== "none") && (
                          <span className="flex shrink-0 items-baseline gap-1.5 text-label font-semibold text-handle [&>svg]:-mt-1 [&>svg]:self-center">
                            {isFinished ? <FinishedIcon /> : made === "ready" ? <ReadyIcon /> : <PartlyIcon />}
                            {isFinished ? t.finished : made === "ready" ? t.chapterReady : t.chapterPartly}
                          </span>
                        )}
                      </span>
                      {number && heading}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </Fragment>
        ))}
      </div>
    </main>
  );
}

type Opened = { book: Book; chapter: Chapter; index: number; names: Names };
type Found = Opened & { /** Takes the book with a chapter that was just read. */ onRead: (book: Book) => void };

/** Finds the book and the chapter: undefined while they load, null if they aren't there. */
function useOpened(bookId: string, chapterId: string, lang: LanguageCode): Found | null | undefined {
  const stored = useBook(bookId);
  const [read, setRead] = useState<Book>();
  const book = read?.id === bookId ? read : stored;
  const index = book?.chapters.findIndex((chapter) => chapter.id === chapterId) ?? -1;
  const names = useNames(book, lang, Math.max(index, 0));
  if (book === null || (book && index < 0)) return null;
  return book && names && { book, chapter: book.chapters[index]!, index, names, onRead: setRead };
}

export function LiveFeedPage({ bookId, chapterId }: { bookId: string; chapterId: string }) {
  const opened = useOpened(bookId, chapterId, useLanguage());
  if (opened === undefined) return <CardsSkeleton color={COLORS[0]!} />;
  if (opened === null) return <Missing />;
  if (bookId === ALICE.id) return <ReadyAlice page={chapterId} />;
  if (isUnread(opened.chapter)) return <ReadPages {...opened} />;
  return <LiveFeed {...opened} />;
}

/** Alice ships with the app in every language, so nobody needs to sign in for it or wait. */
function ReadyAlice({ page }: { page: string }) {
  const router = useRouter();
  useEffect(() => router.replace(`/alice/${page}${location.search}${location.hash}`), [router, page]);
  return page.includes("/") ? <TextSkeleton /> : <CardsSkeleton color={COLORS[0]!} />;
}

const headerOf = (book: Book, names: Names, index: number, lang: LanguageCode) => {
  const { title, author, chapters } = names;
  const name = chapters[index]!;
  return {
    title: title.text,
    titleLang: title.lang,
    author: author?.text,
    authorLang: author?.lang,
    number: name.number,
    chapterTitle: name.isBookTitle ? undefined : name.title,
    chapterLang: name.lang,
    lang,
    back: isOneStory(book) ? "/" : `/book/${book.id}`,
  };
};

/** Shown while there is no card yet: what is being done, or why it can't be. */
function BeforeCards({ header, note, working }: { header: ReturnType<typeof headerOf>; note?: ReactNode; working?: string }) {
  const { lang: ui } = uiText(header.lang);
  const { title, titleLang, chapterTitle, chapterLang } = header;
  const name = chapterTitle ? { text: chapterTitle, lang: chapterLang } : { text: title, lang: titleLang };
  return note ? (
    // Laid out like the card that would be here, with the chapter's name as its headline.
    <main lang={ui} className="flex min-h-svh flex-col md:grid md:grid-cols-2">
      <div className={`flex flex-1 flex-col ${COLORS[0]}`}>
        <FeedHeader {...header} />
        <div className="my-auto px-gutter py-8 md:px-12">
          <div className="@container">
            <h2
              lang={name.lang}
              style={{ "--longest": longestWord(name.text) } as CSSProperties}
              className={`fit-${headlineSize(name.text, false)} font-reading font-medium text-balance`}
            >
              {name.text}
            </h2>
          </div>
        </div>
      </div>
      <div
        role="status"
        className="flex flex-col bg-white px-gutter pt-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] md:justify-center md:px-12"
      >
        {note}
      </div>
    </main>
  ) : (
    <main lang={ui} data-loading={working ? undefined : ""}>
      <CardShape color={COLORS[0]!} header={<FeedHeader {...header} />}>
        <div role="status" className="mt-8 text-title">
          {working && <Working>{working}</Working>}
        </div>
      </CardShape>
    </main>
  );
}

/** Whether a PDF's chapter has no text to show: its pages weren't read yet, or have only pictures. */
const isUnread = ({ pages, blocks }: Chapter) => !!pages && !blocks.length;

/** Has the pages of a PDF's chapter read, which the cards and the passage both need first. */
function ReadPages({ book, chapter, index, names, onRead }: Found) {
  const lang = useLanguage();
  const { lang: ui, t } = uiText(lang);
  const [problem, setProblem] = useState<Problem>();
  useTitle(names.title.text);
  const reading = !!chapter.unread && !problem;
  useEffect(() => {
    if (!reading) return;
    let current = true;
    readChapter(book, chapter).then(
      (next) => current && onRead(next),
      (error) => current && setProblem(problemOf(error)),
    );
    return () => void (current = false);
  }, [reading, book, chapter, onRead]);

  const next = book.chapters[index + 1];
  // Reading them again would find no more, so the reader can only go on.
  const why = chapter.unread ? problem : ({ problem: "invalid" } as const);
  const note = why && (
    <ProblemNote why={why} what="pages" ui={ui} onRetry={() => setProblem(undefined)}>
      {!chapter.unread && next && <LinkButton href={`/book/${book.id}/${next.id}`}>{t.nextChapter}</LinkButton>}
    </ProblemNote>
  );
  return <BeforeCards header={headerOf(book, names, index, lang)} note={note} working={t.readingPages} />;
}

function LiveFeed({ book, chapter, index, names }: Opened) {
  const lang = useLanguage();
  const { lang: ui, t } = uiText(lang);
  const [reading, setReading] = useState<string>();
  const { cards, complete, working, problem, retry } = useMadeChapter(book, chapter, lang, reading);
  const pictures = usePictures(book.id, chapter);
  const sourceLang = book.sourceLang as LanguageCode;
  const { find, load } = useLiveMeanings({ ...book, sourceLang }, lang, (word) => ({
    translation: wordOnCard(cards ?? [], word, lang)?.sentence ?? "",
  }));

  /** The reader watched the first cards being made. */
  const [waited, setWaited] = useState(false);
  const hasCards = !!cards?.length;
  if (working && !hasCards && !waited) setWaited(true);

  // The cards weren't there when the browser looked for the one in the address.
  const restored = useRef(false);
  useLayoutEffect(() => {
    if (!hasCards || restored.current) return;
    restored.current = true;
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, [hasCards]);

  const next = book.chapters[index + 1];
  const name = names.chapters[index]!;
  useTitle(names.title.text);
  const header = headerOf(book, names, index, lang);
  const feed = `/book/${book.id}/${chapter.id}`;
  const note = problem && (
    <ProblemNote why={problem} what="chapter" ui={ui} onRetry={retry}>
      <OriginalLink href={originalAddress(feed, book, chapter, cards ?? [], lang)}>
        {lang === sourceLang ? t.wholeChapter : t.readOriginal}
      </OriginalLink>
    </ProblemNote>
  );

  if (!hasCards) {
    return <BeforeCards header={header} note={note} working={working ? t.firstCards : undefined} />;
  }
  return (
    <Feed
      {...header}
      bookId={book.id}
      feed={feed}
      sourceLang={sourceLang}
      chapter={chapter}
      cards={cards}
      pictures={pictures}
      clipOf={(card) => getClip(cardSpeech(card), lang, true)}
      find={find}
      onTapWord={load}
      onReading={setReading}
      waited={waited}
      coming={
        !complete && !note ? (
          <div role="status" className="mt-8 text-title">
            <Working>{t.moreCards}</Working>
          </div>
        ) : undefined
      }
      end={
        note ? (
          <div role="status">{note}</div>
        ) : (
          <ChapterEnd ui={ui} number={name.number} next={next ? `/book/${book.id}/${next.id}` : "none"} />
        )
      }
    />
  );
}

/** Nothing has to be made for the author's own text, so it can be read whatever went wrong. */
const OriginalLink = ({ href, children }: { href: string; children: string }) => (
  <Link href={href} className="flex min-h-tap items-center font-semibold underline underline-offset-4">
    {children}
  </Link>
);

/** Making cards takes a while, so a moving line shows that it hasn't stopped. */
function Working({ children }: { children: string }) {
  return (
    <>
      <p>{children}</p>
      <div aria-hidden className="working mt-4 h-1 max-w-48" />
    </>
  );
}

/** The text behind one card, or the whole chapter if there is no card in the address. */
export function LivePassagePage({ bookId, chapterId, cardId }: { bookId: string; chapterId: string; cardId?: string }) {
  const wanted = useLanguage();
  // Saved sentences remember their language, which may not be the one in use now.
  const saved = useSearchParams().get("in");
  const lang = saved && saved in LANGUAGES ? (saved as LanguageCode) : wanted;
  const opened = useOpened(bookId, chapterId, lang);
  if (opened === undefined) return <TextSkeleton />;
  if (opened === null) return <Missing />;
  if (bookId === ALICE.id) return <ReadyAlice page={`${chapterId}/${cardId ?? "read"}`} />;
  if (isUnread(opened.chapter)) return <ReadPages {...opened} />;
  return <LivePassage key={`${lang} ${cardId}`} {...opened} lang={lang} cardId={cardId} />;
}

type LivePassageProps = Opened & { lang: LanguageCode; cardId?: string };

/** What has been made of a chapter, or one card's part of it. More is made as the reader gets near the end of that. */
function LivePassage({ book, chapter, index, names, lang, cardId }: LivePassageProps) {
  const wanted = useLanguage();
  const { lang: ui, t } = uiText(wanted);
  const router = useRouter();
  const sourceLang = book.sourceLang as LanguageCode;
  /** The whole chapter is already in the reader's language, so nothing has to be made before they can read it. */
  const whole = !cardId && lang === sourceLang;
  const [reading, setReading] = useState(cardId);
  const made = useMadeChapter(book, chapter, lang, reading, !whole);
  const { cards, translations, problem, retry } = made;
  const complete = whole || made.complete;
  const pictures = usePictures(book.id, chapter);
  /** Someone who reads the original still has its words explained in their own language. */
  const meaningLang = lang === sourceLang ? wanted : lang;
  const textOf = useCallback(
    ({ sentenceId: id }: TappedWord) => {
      const original = sentencesOf(chapter).find((s) => s.id === id)?.text;
      if (lang !== sourceLang) return { original, translation: translations.find((item) => item.sentenceId === id)?.text };
      // Only the original is on the screen. The route looks for a word in the reader's language in the translation.
      return meaningLang === sourceLang ? { translation: original } : { original };
    },
    [chapter, translations, lang, sourceLang, meaningLang],
  );
  const { find, load } = useLiveMeanings({ ...book, sourceLang }, meaningLang, textOf);
  const feed = `/book/${book.id}/${chapter.id}`;
  const next = book.chapters[index + 1];
  const name = names.chapters[index]!;
  useTitle(name.title || names.title.text);

  // A card is named after its first sentence. In another language the cards can be cut differently.
  const first = cardId?.replace(/-card$/, "");
  const at = first ? (cards?.findIndex(({ sentenceIds }) => sentenceIds.includes(first)) ?? -1) : -1;
  const card = cards?.[at];

  // This isn't made in this language yet. The cards come first, and show how far that has got.
  const nothing = cards !== undefined && (cardId ? !card : cards.length === 0 && !whole);
  useEffect(() => {
    if (nothing) router.replace(feed);
  }, [nothing, router, feed]);
  if (!cards || nothing) return <TextSkeleton />;

  const nextCard = card && cards[at + 1];
  // A saved passage can be in another language than the reader's.
  const inLang = lang === wanted ? "" : `?in=${lang}`;
  // Someone reading the original instead of the cards goes on with it in the next chapter.
  const nextPage = next && `/book/${book.id}/${next.id}${whole && inLang ? `/read${inLang}` : ""}`;
  const end = complete ? (
    <ChapterEnd
      ui={ui}
      number={name.number}
      next={nextPage ?? "none"}
      finish={{
        bookId: book.id,
        chapterId: chapter.id,
        feed,
        lang,
        sentences: sentencesOf(chapter).length,
        title: names.title,
        author: names.author,
        number: name.number,
        chapterTitle: name.title,
        picture: chapter.blocks.flatMap(({ id }) => pictures[id] ?? []).at(-1),
        cardIds: card && cards.map(({ id }) => id),
      }}
    />
  ) : (
    <div role="status">
      {problem ? (
        <ProblemNote why={problem} what="chapter" ui={ui} onRetry={retry}>
          <OriginalLink href={originalAddress(feed, book, chapter, cards, lang)}>
            {lang === sourceLang ? t.wholeChapter : t.readOriginal}
          </OriginalLink>
        </ProblemNote>
      ) : (
        <>
          <Working>{t.moreText}</Working>
          <div className="mt-8">
            <ParagraphShape />
          </div>
        </>
      )}
    </div>
  );

  const shown = card ? cardPassage(chapter.blocks, card) : complete ? chapter.blocks : textSoFar(chapter.blocks, cards);
  return (
    <Passage
      bookId={book.id}
      feed={feed}
      number={name.number}
      chapterTitle={name.title}
      titleLang={name.lang}
      card={card}
      cards={card ? [card] : cards}
      more={!card && !complete && !problem}
      book={names.title.text}
      sourceLang={sourceLang}
      lang={lang}
      meaningLang={meaningLang}
      blocks={shown}
      made={sentencesOf({ blocks: shown }).length / (sentencesOf(chapter).length || 1)}
      translations={translations}
      pictures={pictures}
      find={find}
      onTapWord={load}
      onReading={setReading}
      end={
        card ? (
          <PassageEnd
            ui={ui}
            next={nextCard && `${feed}/${nextCard.id}${inLang}`}
            whole={`${feed}/read${inLang}#${card.sentenceIds[0]}`}
          >
            {end}
          </PassageEnd>
        ) : (
          end
        )
      }
    />
  );
}
