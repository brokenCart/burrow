import bn from "@/public/books/alice/c1.bn.json";
import bnTimings from "@/public/books/alice/c1.bn.timings.json";
import en from "@/public/books/alice/c1.en.json";
import enTimings from "@/public/books/alice/c1.en.timings.json";
import gu from "@/public/books/alice/c1.gu.json";
import guTimings from "@/public/books/alice/c1.gu.timings.json";
import hi from "@/public/books/alice/c1.hi.json";
import hiTimings from "@/public/books/alice/c1.hi.timings.json";
import kn from "@/public/books/alice/c1.kn.json";
import knTimings from "@/public/books/alice/c1.kn.timings.json";
import ml from "@/public/books/alice/c1.ml.json";
import mlTimings from "@/public/books/alice/c1.ml.timings.json";
import mr from "@/public/books/alice/c1.mr.json";
import mrTimings from "@/public/books/alice/c1.mr.timings.json";
import or from "@/public/books/alice/c1.or.json";
import orTimings from "@/public/books/alice/c1.or.timings.json";
import pa from "@/public/books/alice/c1.pa.json";
import paTimings from "@/public/books/alice/c1.pa.timings.json";
import ta from "@/public/books/alice/c1.ta.json";
import taTimings from "@/public/books/alice/c1.ta.timings.json";
import te from "@/public/books/alice/c1.te.json";
import teTimings from "@/public/books/alice/c1.te.timings.json";
import { ALICE, ALICE_PICTURES, aliceAudio, aliceMeanings } from "./alice-book";
import type { LanguageCode } from "./config/languages";
import type { Card, Chapter, Translation } from "./types";
import { uiText } from "./ui-text";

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

type Made = { translations: Translation[]; cards: Card[] };

const c1 = (lang: LanguageCode, made: Made, timings: Record<string, number[]>): ChapterText => {
  const { title, author, chapters } = uiText(lang).t.alice;
  return {
    ...made,
    audio: Object.fromEntries(made.cards.map(({ id }) => [id, aliceAudio(id, lang)])),
    timings,
    meanings: aliceMeanings("c1", lang),
    title,
    author,
    chapterTitle: chapters[0]!,
  };
};

export const ALICE_CHAPTERS: Record<string, ReadyChapter> = {
  c1: {
    bookId: "alice",
    sourceLang: "en",
    number: 1,
    chapter: ALICE.chapters[0]!,
    pictures: ALICE_PICTURES,
    languages: {
      hi: c1("hi", hi, hiTimings),
      bn: c1("bn", bn, bnTimings),
      en: c1("en", en, enTimings),
      gu: c1("gu", gu, guTimings),
      kn: c1("kn", kn, knTimings),
      ml: c1("ml", ml, mlTimings),
      mr: c1("mr", mr, mrTimings),
      or: c1("or", or, orTimings),
      pa: c1("pa", pa, paTimings),
      ta: c1("ta", ta, taTimings),
      te: c1("te", te, teTimings),
    },
  },
};
