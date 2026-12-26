"use client";

import { useEffect, useState } from "react";
import { ALICE } from "./alice-book";
import { type ChapterName, chapterNames, isSameTitle, namesOfChapters } from "./chapter-names";
import type { LanguageCode } from "./config/languages";
import { getNames, type TranslatedNames } from "./db";
import { namesLeft, translateNext } from "./make-names";
import type { Book } from "./types";
import { uiText } from "./ui-text";
import { useOnline } from "./use-online";

/** Only the first chapter of Alice is here so far, but it is not the whole book. */
export const isOneStory = (book: Book) => book.id !== ALICE.id && book.chapters.length === 1;

export type Names = ReturnType<typeof namesOf>;

/**
 * What to call a book on screen. A reader's own book keeps its title and author as they
 * are, and its chapter names until they are translated.
 */
function namesOf(book: Book, lang: LanguageCode, translated: TranslatedNames) {
  const isAlice = book.id === ALICE.id;
  const { alice } = uiText(lang).t;
  const { title, author } = isAlice ? alice : book;
  const own = isAlice ? lang : book.sourceLang;
  const names: ChapterName[] = isAlice
    ? chapterNames(alice.chapters)
    : // A story with no chapters has nothing to number.
      isOneStory(book)
      ? [{ title: book.chapters[0]!.title || title }]
      : namesOfChapters(book.chapters);
  const shown = (name: string) =>
    Object.hasOwn(translated, name) ? { text: translated[name]!, lang } : { text: name, lang: own };
  return {
    title,
    author,
    lang: own,
    chapters: names.map((name) => ({
      number: name.number,
      title: shown(name.title).text,
      lang: shown(name.title).lang,
      part: name.part ? shown(name.part) : undefined,
      /** Some books name a chapter after themselves. */
      isBookTitle: isSameTitle(name.title, title),
    })),
  };
}

const NONE: TranslatedNames = {};

/**
 * The names of a book and its chapters. Chapter names in another language than the reader's
 * are translated once, and shown as the book has them until then, or if that fails.
 * Undefined until the book and this device's storage have been read.
 */
export function useNames(book: Book | null | undefined, lang: LanguageCode, first = 0): Names | undefined {
  const [known, setKnown] = useState<{ place: string; names: TranslatedNames }>();
  const [failed, setFailed] = useState<string>();
  const online = useOnline();
  const foreign = !!book && book.id !== ALICE.id && book.sourceLang !== lang;
  const place = `${book?.id} ${lang}`;
  const names = known?.place === place ? known.names : undefined;

  useEffect(() => {
    if (!book || !foreign) return;
    let current = true;
    getNames(book.id, lang)
      .catch(() => undefined)
      .then((saved) => current && setKnown({ place, names: saved ?? {} }));
    return () => void (current = false);
  }, [book, foreign, lang, place]);

  const needsMore = foreign && online && failed !== place && names !== undefined && namesLeft(book, names).length > 0;
  useEffect(() => {
    if (!book || !needsMore) return;
    let current = true;
    translateNext(book, lang, first).then(
      (all) => current && setKnown({ place, names: all }),
      // The book's own names stay. They are tried again the next time a page of the book opens.
      () => current && setFailed(place),
    );
    return () => void (current = false);
    // The names are listed so that the next ones start when some arrive and more are still needed.
  }, [needsMore, names, book, lang, first, place]);

  if (!book || (foreign && !known)) return undefined;
  return namesOf(book, lang, (foreign && names) || NONE);
}
