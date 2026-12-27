"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getClip } from "@/lib/clips";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { LIMITS } from "@/lib/config/limits";
import { ALICE } from "@/lib/alice-book";
import { wordOnCard } from "@/lib/card-words";
import { originalAddress } from "@/lib/make-chapter";
import { cardPassage, textSoFar } from "@/lib/reading";
import { cardSpeech } from "@/lib/spoken";
import type { TappedWord } from "@/lib/page-text";
import type { Book, Chapter } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { useBook, useMadeChapter, usePictures, useProgress } from "@/lib/use-book";
import { useLanguage } from "@/lib/use-language";
import { useLiveMeanings } from "@/lib/use-live-meanings";
import { isOneStory, type Names, useNames } from "@/lib/use-names";
import { placeKey, useStored } from "@/lib/stored";
import { useTitle } from "@/lib/use-title";
import { useUnlimited } from "@/lib/use-unlimited";
import { LinkButton } from "./button";
import { ChapterEnd } from "./chapter-end";
import { COLORS, Feed, FeedHeader } from "./feed";
import { BackIcon, PartlyIcon, ReadyIcon } from "./icons";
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
        <Link href="/" aria-label={t.toLibrary} className="flex size-tap shrink-0 items-center justify-center">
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
        {place && (
          <LinkButton href={place} className="mt-5 w-full">
            {t.resume}
          </LinkButton>
        )}
        <h2 className="mt-8 text-title font-semibold">{t.chapterList}</h2>
        {!unlimited && <p className="mt-1 text-label text-muted">{t.chapterNote(LIMITS.perDay.chapters)}</p>}
        {partsOf(names.chapters).map(({ part, chapters }) => (
          <Fragment key={chapters[0]!.index}>
            {part && <Soft as="h3" {...part} className="mt-8 text-title font-semibold text-balance" />}
            <ol className="mt-3 divide-y divide-rule border-y border-rule">
              {chapters.map(({ index, number, title, lang }) => {
                const { id } = book.chapters[index]!;
                const made = progress[id] ?? "none";
                // Chapters with cards stand out from the ones that still have to be made.
                const weight = made === "none" ? "" : "font-semibold";
                const heading = title && <Soft text={title} lang={lang} className={`min-w-0 break-words ${weight}`} />;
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
          </Fragment>
        ))}
      </div>
    </main>
  );
}

type Opened = { book: Book; chapter: Chapter; index: number; names: Names };

/** Finds the book and the chapter: undefined while they load, null if they aren't there. */
function useOpened(bookId: string, chapterId: string, lang: LanguageCode): Opened | null | undefined {
  const book = useBook(bookId);
  const index = book?.chapters.findIndex((chapter) => chapter.id === chapterId) ?? -1;
  const names = useNames(book, lang, Math.max(index, 0));
  if (book === null || (book && index < 0)) return null;
  return book && names && { book, chapter: book.chapters[index]!, index, names };
}

export function LiveFeedPage({ bookId, chapterId }: { bookId: string; chapterId: string }) {
  const opened = useOpened(bookId, chapterId, useLanguage());
  if (opened === undefined) return <CardsSkeleton color={COLORS[0]!} />;
  if (opened === null) return <Missing />;
  if (bookId === ALICE.id) return <ReadyAlice page={chapterId} />;
  return <LiveFeed {...opened} />;
}

/** Alice ships with the app in every language, so nobody needs to sign in for it or wait. */
function ReadyAlice({ page }: { page: string }) {
  const router = useRouter();
  useEffect(() => router.replace(`/alice/${page}${location.search}${location.hash}`), [router, page]);
  return page.includes("/") ? <TextSkeleton /> : <CardsSkeleton color={COLORS[0]!} />;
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
  const header = {
    title: names.title.text,
    titleLang: names.title.lang,
    author: names.author?.text,
    authorLang: names.author?.lang,
    number: name.number,
    chapterTitle: name.isBookTitle ? undefined : name.title,
    chapterLang: name.lang,
    lang,
    back: isOneStory(book) ? "/" : `/book/${book.id}`,
  };
  const feed = `/book/${book.id}/${chapter.id}`;
  const note = problem && (
    <ProblemNote why={problem} what="chapter" ui={ui} onRetry={retry}>
      <OriginalLink href={originalAddress(feed, book, chapter, cards ?? [], lang)}>
        {lang === sourceLang ? t.wholeChapter : t.readOriginal}
      </OriginalLink>
    </ProblemNote>
  );

  if (!hasCards) {
    return note ? (
      <main lang={ui} className={`flex min-h-svh flex-col ${COLORS[0]}`}>
        <FeedHeader {...header} />
        <div role="status" className="my-auto px-gutter py-10 text-title md:px-12">
          {note}
        </div>
      </main>
    ) : (
      <main lang={ui} data-loading={working ? undefined : ""}>
        <CardShape color={COLORS[0]!} header={<FeedHeader {...header} />}>
          <div role="status" className="mt-8 text-title">
            {working && <Working>{t.firstCards}</Working>}
          </div>
        </CardShape>
      </main>
    );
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
  const textOf = useCallback(
    ({ sentenceId: id }: TappedWord) => ({
      original: chapter.blocks.flatMap((b) => (b.type === "p" ? b.sentences : [])).find((s) => s.id === id)?.text ?? "",
      translation: translations.find((item) => item.sentenceId === id)?.text ?? "",
    }),
    [chapter, translations],
  );
  const { find, load } = useLiveMeanings({ ...book, sourceLang }, lang, textOf);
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
    <ChapterEnd ui={ui} number={name.number} next={nextPage ?? "none"} />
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
      blocks={card ? cardPassage(chapter.blocks, card) : complete ? chapter.blocks : textSoFar(chapter.blocks, cards)}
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
