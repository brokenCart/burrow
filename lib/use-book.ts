"use client";

import { useCallback, useEffect, useState } from "react";
import type { Picture } from "./alice";
import { ALICE, ALICE_PICTURES } from "./alice-book";
import { pickImages } from "./cards";
import type { LanguageCode } from "./config/languages";
import { type ChapterResult, getBook, getChapter, getImage } from "./db";
import { READER } from "./epub/reader";
import { type Problem, problemOf } from "./live";
import { cardsToRead, isComplete, makeNext, type Progress, progressOf } from "./make-chapter";
import type { Book, Chapter } from "./types";
import { useWhenOnline } from "./use-online";

/** Alice, or a book saved on this device: undefined while it loads, null if it isn't here. */
export function useBook(id: string) {
  const [book, setBook] = useState<Book | null | undefined>(id === ALICE.id ? ALICE : undefined);
  useEffect(() => {
    if (id === ALICE.id) return;
    let current = true;
    const load = async () => {
      const before = await getBook(id);
      let stored = before;
      if (before?.readBy && before.readBy !== READER) {
        const moves = await import("./add-book").then(({ readAgain }) => readAgain(before)).catch(() => undefined);
        if (!current) return;
        if (moves) {
          // Everything on this page can have another address now, so it opens again there.
          history.replaceState(null, "", moves.address(location.pathname + location.search + location.hash));
          return location.reload();
        }
        // Another tab may have done it meanwhile. What is made from now on has to belong to the new copy.
        stored = await getBook(id);
      }
      if (current) setBook(stored?.book ?? null);
    };
    load().catch(() => current && setBook(null));
    return () => void (current = false);
  }, [id]);
  return book;
}

/** How much of each chapter is made in a language, by chapter ID. Empty until storage has been read. */
export function useProgress(book: Book | null | undefined, lang: LanguageCode) {
  const [found, setFound] = useState<{ lang: LanguageCode; chapters: Record<string, Progress> }>();
  useEffect(() => {
    if (!book) return;
    let current = true;
    Promise.all(
      book.chapters.map(async (chapter) => {
        const result = await getChapter(book.id, chapter.id, lang);
        return [chapter.id, progressOf(chapter, result)] as const;
      }),
    ).then(
      (all) => current && setFound({ lang, chapters: Object.fromEntries(all) }),
      // Without storage nothing has been kept, so there is nothing to mark.
      () => {},
    );
    return () => void (current = false);
  }, [book, lang]);
  return found?.lang === lang ? found.chapters : {};
}

/** How many finished cards to keep ahead of the reader. */
const AHEAD = 3;

/**
 * What has been made for a chapter. More is made as the reader gets near the end
 * of it, so nobody pays for pages that are never opened.
 */
export function useMadeChapter(
  book: Book,
  chapter: Chapter,
  lang: LanguageCode,
  /** The card the reader is at. */
  reading: string | undefined,
  /** Whether to make more. */
  making = true,
) {
  const [made, setMade] = useState<{ lang: LanguageCode; result: ChapterResult }>();
  const [problem, setProblem] = useState<Problem>();
  const result = made?.lang === lang ? made.result : undefined;
  const ready = result && cardsToRead(chapter, result.cards);

  useEffect(() => {
    let current = true;
    getChapter(book.id, chapter.id, lang)
      .catch(() => undefined)
      .then((saved) => {
        if (!current) return;
        setProblem(undefined);
        setMade({ lang, result: saved ?? { translations: [], cards: [] } });
      });
    return () => void (current = false);
  }, [book.id, chapter.id, lang]);

  useWhenOnline(problem?.problem === "offline", () => setProblem(undefined));

  const complete = result !== undefined && isComplete(chapter, result);
  const at = ready?.findIndex((card) => card.id === reading) ?? -1;
  const needsMore = making && ready !== undefined && !complete && !problem && ready.length - Math.max(at, 0) <= AHEAD;

  useEffect(() => {
    if (!needsMore) return;
    let current = true;
    makeNext(book, chapter, lang).then(
      (next) => current && setMade({ lang, result: next }),
      async (error) => {
        // Some of it may have been made before the rest failed.
        const saved = await getChapter(book.id, chapter.id, lang).catch(() => undefined);
        if (!current) return;
        if (saved) setMade({ lang, result: saved });
        setProblem(problemOf(error));
      },
    );
    return () => void (current = false);
    // The result is listed so that the next part starts when one arrives and more is still needed.
  }, [needsMore, result, book, chapter, lang]);

  return {
    /** Undefined until this device's storage has been read. */
    cards: ready && pickImages(chapter, ready),
    translations: result?.translations ?? [],
    complete,
    working: needsMore,
    problem,
    retry: useCallback(() => setProblem(undefined), []),
  };
}

/** Ornaments and dividers are smaller than this, in pixels. */
const SMALLEST = 120;

/** The pictures of a chapter, by block ID. */
export function usePictures(bookId: string, chapter: Chapter) {
  const [pictures, setPictures] = useState(bookId === ALICE.id ? ALICE_PICTURES : {});
  useEffect(() => {
    if (bookId === ALICE.id) return;
    const urls: string[] = [];
    let current = true;
    const load = async (src: string): Promise<Picture | undefined> => {
      const blob = await getImage(bookId, src);
      if (!blob || !current) return;
      const url = URL.createObjectURL(blob);
      urls.push(url);
      const image = new Image();
      image.src = url;
      await image.decode();
      const { naturalWidth: width, naturalHeight: height } = image;
      if (Math.min(width, height) < SMALLEST) return;
      return { src: url, width, height, inColor: isInColor(image) };
    };
    const blocks = chapter.blocks.flatMap((block) => (block.type === "img" ? [block] : []));
    Promise.all(blocks.map(async ({ id, src }) => [id, await load(src).catch(() => undefined)] as const)).then(
      (all) => current && setPictures(Object.fromEntries(all.filter((entry): entry is [string, Picture] => !!entry[1]))),
    );
    return () => {
      current = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [bookId, chapter]);
  return pictures;
}

/** Black line art takes on the card's color. Photographs and paintings keep their own. */
function isInColor(image: HTMLImageElement): boolean {
  const size = 24;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return true;
  context.fillStyle = "white";
  context.fillRect(0, 0, size, size);
  context.drawImage(image, 0, 0, size, size);
  const { data } = context.getImageData(0, 0, size, size);
  let colored = 0;
  let light = 0;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
    if (Math.max(r, g, b) - Math.min(r, g, b) > 40) colored++;
    if (Math.min(r, g, b) > 170) light++;
  }
  const pixels = size * size;
  return colored > pixels / 10 || light < pixels / 3;
}
