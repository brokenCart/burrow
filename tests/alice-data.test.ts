import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { parseEpub } from "@/lib/epub/parse";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import type { Card, Chapter, Translation } from "@/lib/types";
import { type Meanings, wordKey, wordsIn } from "@/lib/words";

const read = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(`public/books/alice/${name}`, "utf8")) as T;

const chapter = await read<Chapter>("c1.json");
const sentences = chapter.blocks.flatMap((b) => (b.type === "p" ? b.sentences : []));
const ids = sentences.map((s) => s.id);
const hindi = await read<{ cards: Card[] }>("c1.hi.json");

it("the saved Alice chapter is what the parser produces today", async () => {
  const dom = new (new JSDOM().window.DOMParser)();
  const { book } = await parseEpub(await readFile("books/alice.epub"), "alice", dom);
  expect(chapter).toEqual(book.chapters[0]);
});

describe.each(Object.keys(LANGUAGES) as LanguageCode[])("Alice in %s", async (lang) => {
  const { translations, cards } = await read<{ translations: Translation[]; cards: Card[] }>(`c1.${lang}.json`);

  it("has one translation for each sentence, in order", () => {
    expect(translations.map((t) => t.sentenceId)).toEqual(ids);
    expect(translations.every((t) => t.text.trim() !== "" && t.lang === lang)).toBe(true);
  });

  it("has no English left in it", () => {
    if (lang === "en") return;
    const texts = [...translations.map((t) => t.text), ...cards.flatMap((c) => [c.headline, c.body])];
    expect(texts.filter((text) => /[A-Za-z]/.test(text))).toEqual([]);
  });

  it("has cards that cover the chapter, in order", () => {
    expect(cards.flatMap((c) => c.sentenceIds)).toEqual(ids);
  });

  it("has the same cards and pictures as Hindi, because they share an address", () => {
    const shape = (list: Card[]) => list.map(({ id, sentenceIds, imageId }) => ({ id, sentenceIds, imageId }));
    expect(shape(cards)).toEqual(shape(hindi.cards));
  });

  it("has a meaning for every word on its cards", async () => {
    const meanings = (await read<Meanings>(`c1.${lang}.meanings.json`))[lang]!;
    const words = cards.flatMap((card) => [card.headline, card.body]).flatMap((text) => wordsIn(text, lang));
    expect(words.filter(({ text }) => !meanings[wordKey(text)]).map(({ text }) => text)).toEqual([]);
  });

  it("quotes only lines that are in the card's own passage", () => {
    const textOf = new Map(translations.map((t) => [t.sentenceId, t.text]));
    for (const card of cards.filter((c) => c.headline.startsWith("“"))) {
      const passage = card.sentenceIds.map((id) => textOf.get(id)).join(" ");
      expect(passage).toContain(card.headline.slice(1, -1));
    }
  });
});
