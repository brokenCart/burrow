"use client";

import Link from "next/link";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import type { Picture } from "@/lib/alice";
import { drawCard, sharePicture } from "@/lib/card-picture";
import type { LanguageCode } from "@/lib/config/languages";
import { listWords } from "@/lib/db";
import { finishChapter, openedAll, useFinished, useReadingDays } from "@/lib/stored";
import { uiText } from "@/lib/ui-text";
import { OutlineButton } from "./button";
import { FallingLetters } from "./falling-letters";
import { ShareIcon } from "./icons";

type Named = { text: string; lang: string };
export type Finish = {
  bookId: string;
  chapterId: string;
  /** The address of the cards. Every page of the chapter starts with it. */
  feed: string;
  /** The language it was read in. */
  lang: LanguageCode;
  /** How many sentences the chapter has. */
  sentences: number;
  title: Named;
  author?: Named;
  number?: number;
  chapterTitle: string;
  picture?: Picture;
  /** On a page with one card's text: all the cards of the chapter. Their texts must have been opened too. */
  cardIds?: string[];
};

/** How long a text that fits on the screen has to be there before it counts as read. */
const SHORT_MS = 4000;

/** Notices that the reader has got to the end of a chapter, celebrates it once, and says what they have read. */
export function ChapterFinish({ ui, finish }: { ui: LanguageCode; finish: Finish }) {
  const { bookId, chapterId, feed, lang, sentences, cardIds } = finish;
  const { t } = uiText(ui);
  const end = useRef<HTMLDivElement>(null);
  const finished = useFinished(bookId).includes(chapterId);
  const days = useReadingDays();
  const [falling, setFalling] = useState(false);
  const [words, setWords] = useState(0);
  const [sharing, setSharing] = useState<"drawing" | "copied" | "downloaded" | "failed">();

  /** The words that were looked up in this chapter, on its cards or in its text. */
  const countWords = useCallback(() => {
    const isHere = (href: string) => /^[/#]/.test(href.slice(feed.length)) && href.startsWith(feed);
    // Without storage there are none to count.
    listWords().then((all) => setWords(all.filter(({ href }) => isHere(href)).length), () => {});
  }, [feed]);

  const reached = useEffectEvent(() => {
    countWords();
    // This page is the last card's, and counts as opened.
    if (cardIds && !openedAll(bookId, cardIds.slice(0, -1))) return;
    const isNew = finishChapter(bookId, chapterId);
    if (isNew && !matchMedia("(prefers-reduced-motion: reduce)").matches) setFalling(true);
  });

  useEffect(() => {
    let opening = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver((entries) => {
      const atOnce = opening;
      opening = false;
      clearTimeout(timer);
      if (!entries.at(-1)!.isIntersecting) return;
      if (!atOnce) reached();
      // A link can lead straight to the end, and then nothing was read. A short text is all there from the start.
      else if (scrollY === 0) timer = setTimeout(() => reached(), SHORT_MS);
    });
    observer.observe(end.current!);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (finished) countWords();
  }, [finished, countWords]);

  async function share() {
    const { number, title, author, chapterTitle, picture } = finish;
    const { t: own } = uiText(lang);
    setSharing("drawing");
    try {
      const image = await drawCard({
        headline: own.iFinished(number ? own.chapter(number) : chapterTitle || title.text),
        body: number && chapterTitle ? `${own.readInThis}: ${chapterTitle}` : own.readInThis,
        lang,
        title,
        author,
        picture,
        color: "--color-card-blue",
      });
      const done = await sharePicture(image, `burrow-${chapterId}.png`, own.readingOnBurrow);
      setSharing(done === "shared" ? undefined : done);
    } catch {
      setSharing("failed");
    }
  }

  return (
    <>
      <div ref={end} className="h-px" />
      {/* Always present, so that screen readers announce it when it appears. */}
      <div role="status">
        {finished && (
          <>
            <p>{t.chapterSummary(sentences, words)}</p>
            {days > 0 && <p className="text-muted">{t.daysRead(days)}</p>}
          </>
        )}
      </div>
      {finished && (
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <OutlineButton onClick={share} disabled={sharing === "drawing"}>
            <ShareIcon />
            {t.share}
          </OutlineButton>
          {words > 0 && (
            <Link href="/words" className="flex min-h-tap items-center font-semibold underline underline-offset-4">
              {t.myWords}
            </Link>
          )}
        </div>
      )}
      <p role="status" className="mt-2 text-label empty:mt-0">
        {sharing === "downloaded" && t.pictureSaved}
        {sharing === "copied" && `${t.pictureSaved} ${t.messageCopied}`}
        {sharing === "failed" && t.pictureFailed}
      </p>
      {falling && <FallingLetters lang={lang} onOver={() => setFalling(false)} />}
    </>
  );
}
