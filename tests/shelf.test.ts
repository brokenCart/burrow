import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkedLanguage } from "@/lib/epub/language";
import { fixSlips } from "@/lib/epub/slips";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { SHELF, shelfFor } from "@/lib/shelf";
import type { Book } from "@/lib/types";

const DIR = "public/books/shelf";
const read = (id: string) => JSON.parse(readFileSync(`${DIR}/${id}.json`, "utf8")) as Book;
const LETTERS = {
  Devanagari: /\p{Script=Devanagari}/u, Bengali: /\p{Script=Bengali}/u, Tamil: /\p{Script=Tamil}/u,
  Telugu: /\p{Script=Telugu}/u, Kannada: /\p{Script=Kannada}/u, Malayalam: /\p{Script=Malayalam}/u,
  Gujarati: /\p{Script=Gujarati}/u, Gurmukhi: /\p{Script=Gurmukhi}/u, Odia: /\p{Script=Oriya}/u, Latin: /\p{Script=Latin}/u,
};

describe("the shelf", () => {
  it("has a book in every language", () => {
    expect(new Set(SHELF.map(({ lang }) => lang))).toEqual(new Set(Object.keys(LANGUAGES)));
  });

  it("starts with the books in the reader's language, and leaves none out", () => {
    for (const lang of Object.keys(LANGUAGES) as LanguageCode[]) {
      expect(shelfFor(lang)[0]!.lang).toBe(lang);
      expect(shelfFor(lang)).toHaveLength(SHELF.length);
    }
  });

  it("has no files that belong to no book", () => {
    const known = new Set(SHELF.flatMap(({ id }) => [id, `${id}.json`]));
    expect(readdirSync(DIR).filter((name) => !known.has(name))).toEqual([]);
  });
});

describe.each(SHELF)("$id", ({ id, lang, title, cover, names }) => {
  const book = read(id);
  const paragraphs = book.chapters.flatMap(({ blocks }) => blocks.flatMap((block) => (block.type === "p" ? [block] : [])));
  const sentences = paragraphs.flatMap((block) => block.sentences);

  it("is the book the shelf says it is", () => {
    expect([book.id, book.title, book.sourceLang, book.cover]).toEqual([id, title, lang, cover]);
    expect(checkedLanguage(lang, sentences.slice(0, 200).map(({ text }) => text).join(" "))).toBe(lang);
  });

  it("names itself in every language, in that language's letters", () => {
    for (const [other, name] of Object.entries(names)) {
      for (const text of name) {
        for (const [script, letters] of Object.entries(LETTERS)) {
          expect(letters.test(text), `${text} in ${other}`).toBe(script === LANGUAGES[other as LanguageCode].script);
        }
      }
    }
    expect(names[lang]).toEqual([book.title.replace("'", "’"), book.author]);
  });

  it("numbers its chapters, paragraphs and sentences in order", () => {
    book.chapters.forEach((chapter, c) => {
      expect(chapter.id).toBe(`c${c + 1}`);
      expect(chapter.title).not.toBe("");
      const texts = chapter.blocks.filter((block) => block.type === "p");
      expect(texts.length).toBeGreaterThan(0);
      texts.forEach((block, p) => {
        expect(block.id).toBe(`c${c + 1}-p${p + 1}`);
        block.sentences.forEach((sentence, s) => expect(sentence.id).toBe(`${block.id}-s${s + 1}`));
      });
    });
  });

  it("has sentences the server accepts, and none of the site's own notes", () => {
    for (const { text } of sentences) {
      expect(text.trim()).not.toBe("");
      expect(text.length).toBeLessThanOrEqual(4000);
      expect(text).not.toMatch(/wikisource|gutenberg|creativecommons|transcriber|sikhbookclub|[↑←→]/i);
    }
  });

  it("has none of the slips that the EPUB reader puts right", () => {
    for (const { text } of sentences) expect(fixSlips(text, lang).text).toBe(text);
  });

  it("has every picture it shows", () => {
    const pictures = book.chapters.flatMap(({ blocks }) => blocks.flatMap((block) => (block.type === "img" ? [block.src] : [])));
    for (const src of [...pictures, ...(cover ? [cover] : [])]) expect(existsSync(`${DIR}/${src}`), src).toBe(true);
  });
});
