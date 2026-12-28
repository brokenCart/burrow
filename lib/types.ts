import type { ReadPage } from "./sarvam/pages";

/** A half-open [start, end) range of characters in the sentence text. */
export type TextRange = [start: number, end: number];

/** IDs look like "c1-p4-s2": chapter 1, paragraph 4, sentence 2. */
export type Sentence = {
  id: string;
  text: string;
  emphasis?: TextRange[];
  /** Where the lines of a poem end. The text has a space there, or ends. */
  breaks?: number[];
};

export type Block =
  | { type: "p"; id: string; sentences: Sentence[] }
  | { type: "img"; id: string; src: string; alt?: string };

export type Chapter = {
  id: string;
  /** What the book's contents call it. */
  title: string;
  /** The part of the book it is in, if chapters in other parts have the same title: the play that "Act I" belongs to. */
  part?: string;
  /** The line it opens with, if the book marks that as a heading. */
  heading?: string;
  /** The first and last page, counted from 1, if the book is a PDF. */
  pages?: [first: number, last: number];
  /** The pages haven't been read yet, so there are no blocks. */
  unread?: true;
  /** What was read before the rest failed, so that it isn't paid for again. The last page is counted from 1. */
  partlyRead?: { last: number; pages: ReadPage[] };
  blocks: Block[];
};

export type Book = {
  id: string;
  title: string;
  author?: string;
  sourceLang: string;
  /** The path of the cover picture inside the EPUB. */
  cover?: string;
  chapters: Chapter[];
};

export type Card = {
  id: string;
  chapterId: string;
  /** The source passage, in order. */
  sentenceIds: string[];
  headline: string;
  body: string;
  imageId?: string;
};

export type Translation = {
  sentenceId: string;
  lang: string;
  text: string;
  phrases?: { src: string; dst: string }[];
};
