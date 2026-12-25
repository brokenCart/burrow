import c1Hindi from "@/public/books/alice/c1.hi.json";
import c1HindiTimings from "@/public/books/alice/c1.hi.timings.json";
import { ALICE, ALICE_PICTURES } from "./alice-book";
import type { LanguageCode } from "./config/languages";
import type { Card, Chapter, Translation } from "./types";
import { hi } from "./ui-text/hi";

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
export type Picture = {
  src: string;
  width: number;
  height: number;
  /** Set for pictures that are not black line art. */
  inColor?: boolean;
};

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

export const ALICE_CHAPTERS: Record<string, ReadyChapter> = {
  c1: {
    bookId: "alice",
    sourceLang: "en",
    number: 1,
    chapter: ALICE.chapters[0]!,
    pictures: ALICE_PICTURES,
    languages: {
      hi: {
        ...c1Hindi,
        audio: Object.fromEntries(c1Hindi.cards.map(({ id }) => [id, `/books/alice/audio/${id}.hi.mp3`])),
        timings: c1HindiTimings,
        meanings: "/books/alice/c1.hi.meanings.json",
        title: hi.alice.title,
        author: hi.alice.author,
        chapterTitle: hi.alice.chapters[0]!,
      },
    },
  },
};
