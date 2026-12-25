import c1 from "@/public/books/alice/c1.json";
import c1Hindi from "@/public/books/alice/c1.hi.json";
import c1HindiTimings from "@/public/books/alice/c1.hi.timings.json";
import type { LanguageCode } from "./config/languages";
import type { Card, Chapter, Translation } from "./types";

export type ChapterText = {
  title: string;
  author: string;
  chapterTitle: string;
  /** The address of the prepared audio for each card, by card ID. */
  audio: Record<string, string>;
  /** When each word of a card is spoken, in seconds, by card ID. */
  timings: Record<string, number[]>;
  /** The address of the prepared word meanings. */
  meanings: string;
  translations: Translation[];
  cards: Card[];
};
export type Picture = { src: string; width: number; height: number };

/** A chapter with everything its screens need. */
export type ReadyChapter = {
  bookId: string;
  sourceLang: LanguageCode;
  number: number;
  chapter: Chapter;
  /** Keyed by image block ID. */
  pictures: Record<string, Picture>;
  languages: Partial<Record<LanguageCode, ChapterText>>;
};

/** Tenniel's illustrations, enlarged from the EPUB and cleaned to black on white. */
const picture = (name: string, width: number, height: number): Picture => ({
  src: `/books/alice/${name}.webp`,
  width,
  height,
});

export const ALICE_CHAPTERS: Record<string, ReadyChapter> = {
  c1: {
    bookId: "alice",
    sourceLang: "en",
    number: 1,
    chapter: c1 as Chapter,
    pictures: {
      "c1-i1": picture("c1-i1", 784, 1162),
      "c1-i2": picture("c1-i2", 924, 902),
      "c1-i3": picture("c1-i3", 786, 1132),
    },
    languages: {
      hi: {
        ...c1Hindi,
        audio: Object.fromEntries(c1Hindi.cards.map(({ id }) => [id, `/books/alice/audio/${id}.hi.mp3`])),
        timings: c1HindiTimings,
        meanings: "/books/alice/c1.hi.meanings.json",
        title: "ऐलिस इन वंडरलैंड",
        author: "लुइस कैरल",
        chapterTitle: "ख़रगोश के बिल में",
      },
    },
  },
};
