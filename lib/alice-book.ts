import c1 from "@/public/books/alice/c1.json";
import type { Picture } from "./alice";
import type { LanguageCode } from "./config/languages";
import type { Book, Chapter } from "./types";

/** Tenniel's illustrations, enlarged from the EPUB and cleaned to black on white. */
const picture = (name: string, width: number, height: number): Picture => ({
  src: `/books/alice/${name}.webp`,
  width,
  height,
});

export const ALICE_PICTURES: Record<string, Picture> = {
  "c1-i1": picture("c1-i1", 784, 1162),
  "c1-i2": picture("c1-i2", 924, 902),
  "c1-i3": picture("c1-i3", 786, 1132),
};

/** The book itself, for making it in languages that aren't prepared. Chapter 1 for now. */
export const ALICE: Book = {
  id: "alice",
  title: "Alice’s Adventures in Wonderland",
  author: "Lewis Carroll",
  sourceLang: "en",
  chapters: [c1 as Chapter],
};

/** The address of the prepared recording of a card. */
export const aliceAudio = (cardId: string, lang: LanguageCode) => `/books/alice/audio/${cardId}.${lang}.mp3`;

/** The address of the prepared word meanings for a chapter. */
export const aliceMeanings = (chapterId: string, lang: LanguageCode) => `/books/alice/${chapterId}.${lang}.meanings.json`;
/** Its cards and translation, for the library's reminder. The pages have their own copy. */
export const aliceText = (chapterId: string, lang: LanguageCode) => `/books/alice/${chapterId}.${lang}.json`;
