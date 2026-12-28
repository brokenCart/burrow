"use client";

import { useEffect, useState } from "react";
import { ALICE } from "./alice-book";
import { type ChapterName, chapterNames, isSameTitle, namesOfChapters } from "./chapter-names";
import type { LanguageCode } from "./config/languages";
import { numberedLabel } from "./epub/contents";
import { getNames, type TranslatedNames } from "./db";
import { type From, namesLeft, translateNext } from "./make-names";
import type { Book } from "./types";
import { uiText } from "./ui-text";
import { useOnline } from "./use-online";

/** Only the first chapter of Alice is here so far, but it is not the whole book. */
export const isOneStory = (book: Book) => book.id !== ALICE.id && book.chapters.length === 1;

/** A name, and the language it is in. */
type Name = { text: string; lang: string };
export type Names = ReturnType<typeof namesOf>;

/** Shows a name as the book has it until it is translated. */
const showing =
  (book: Book, lang: LanguageCode, translated: TranslatedNames) =>
  (name: string): Name =>
    Object.hasOwn(translated, name) ? { text: translated[name]!, lang } : { text: name, lang: book.sourceLang };

/** What to call a book and its chapters on screen. */
function namesOf(book: Book, lang: LanguageCode, translated: TranslatedNames) {
  const isAlice = book.id === ALICE.id;
  const { alice, pages: pagesText } = uiText(lang).t;
  const { title, author } = isAlice ? alice : book;
  const names: ChapterName[] = isAlice
    ? chapterNames(alice.chapters)
    : // A story with no chapters has nothing to number.
      isOneStory(book)
      ? [{ title: book.chapters[0]!.title || title }]
      : namesOfChapters(book.chapters);
  // Counting parts that are only some pages would give the chapters among them the wrong numbers.
  const hasParts = book.chapters.some((chapter) => chapter.pages && !chapter.title);
  const shown = isAlice ? (text: string): Name => ({ text, lang }) : showing(book, lang, translated);
  return {
    title: shown(title),
    author: author ? shown(author) : undefined,
    chapters: names.map((name, index) => {
      const { title: own, pages } = book.chapters[index] ?? { title: name.title };
      const isPart = !own && !!pages && !isOneStory(book);
      const range = [...new Set(pages)].join("–");
      const { text, lang: titleLang } = isPart ? { text: pagesText(range), lang } : shown(name.title);
      return {
        number: hasParts && !numberedLabel(own) && (name.part || name.title === own) ? undefined : name.number,
        title: text,
        lang: titleLang,
        part: name.part ? shown(name.part) : undefined,
        /** Some books name a chapter after themselves. */
        isBookTitle: !isPart && isSameTitle(name.title, title),
      };
    }),
  };
}

const NONE: TranslatedNames = {};

/**
 * The translated names of a reader's own book in another language than theirs. Each is
 * translated once. Undefined until the book and this device's storage have been read.
 */
function useTranslated(book: Book | null | undefined, lang: LanguageCode, from: From): TranslatedNames | undefined {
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

  const needsMore = foreign && online && failed !== place && names !== undefined && namesLeft(book, names, from).length > 0;
  useEffect(() => {
    if (!book || !needsMore) return;
    let current = true;
    translateNext(book, lang, from).then(
      (all) => current && setKnown({ place, names: all }),
      // The book's own names stay. They are tried again the next time a page of the book opens.
      () => current && setFailed(place),
    );
    return () => void (current = false);
    // The names are listed so that the next ones start when some arrive and more are still needed.
  }, [needsMore, names, book, lang, from, place]);

  if (!book) return undefined;
  return foreign ? names : NONE;
}

/** The names of a book and its chapters, starting with the chapter the reader is at. Undefined while they load. */
export function useNames(book: Book | null | undefined, lang: LanguageCode, first = 0): Names | undefined {
  const translated = useTranslated(book, lang, first);
  return book && translated ? namesOf(book, lang, translated) : undefined;
}

/** Only the title and author, for the library. Undefined while they load. */
export function useBookName(book: Book, lang: LanguageCode): { title: Name; author?: Name } | undefined {
  const translated = useTranslated(book, lang, "book");
  if (!translated) return undefined;
  const shown = showing(book, lang, translated);
  return { title: shown(book.title), author: book.author ? shown(book.author) : undefined };
}
