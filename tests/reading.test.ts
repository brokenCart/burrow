import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { ALICE_CHAPTERS } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";
import { cardPassage, pieces, readingUnits } from "@/lib/reading";
import { cardSpeech, spokenWords } from "@/lib/spoken";
import { type Meanings, wordKey, wordsIn } from "@/lib/words";

const sentence = (id: string, words: number) => ({ id, text: Array(words).fill("word").join(" ") });

describe("readingUnits", () => {
  it("groups short sentences and keeps their order", () => {
    const units = readingUnits([sentence("a", 5), sentence("b", 5), sentence("c", 8)], 12);
    expect(units.map((u) => u.map((s) => s.id))).toEqual([["a", "b"], ["c"]]);
  });

  it("keeps a sentence whole even when it is over the limit", () => {
    expect(readingUnits([sentence("a", 50), sentence("b", 2)], 12)).toHaveLength(2);
  });
});

describe("pieces", () => {
  const plain = { emphasised: false, marked: false };

  it("marks only the emphasised words and loses nothing", () => {
    expect(pieces({ text: "so very odd", emphasis: [[3, 7]] })).toEqual([
      { ...plain, text: "so " },
      { ...plain, text: "very", emphasised: true },
      { ...plain, text: " odd" },
    ]);
  });

  it("marks a tapped word inside emphasis", () => {
    expect(pieces({ text: "took a watch", emphasis: [[0, 12]] }, [7, 12])).toEqual([
      { text: "took a ", emphasised: true, marked: false },
      { text: "watch", emphasised: true, marked: true },
    ]);
  });
});

describe("lines of a poem", () => {
  it("end where the book ends them, also at the end of a sentence", () => {
    const line = (text: string) => ({ emphasised: false, marked: false, text });
    expect(pieces({ text: "One line and two.", breaks: [9, 17] })).toEqual([
      { ...line("One line "), endsLine: true },
      { ...line("and two."), endsLine: true },
    ]);
  });
});

describe.each(Object.values(ALICE_CHAPTERS))("Alice chapter $number", ({ chapter, pictures, languages }) => {
  it("has a picture file entry for every illustration", () => {
    const ids = chapter.blocks.filter((b) => b.type === "img").map((b) => b.id);
    expect(Object.keys(pictures)).toEqual(ids);
  });

  it("gives each card its own sentences, and shows every picture exactly once", () => {
    for (const { cards } of Object.values(languages)) {
      const passages = cards.map((card) => cardPassage(chapter.blocks, card));
      passages.forEach((blocks, i) => {
        const ids = blocks.flatMap((b) => (b.type === "p" ? b.sentences.map((s) => s.id) : []));
        expect(ids).toEqual(cards[i]!.sentenceIds);
      });
      const shown = passages.flat().filter((b) => b.type === "img").map((b) => b.id);
      expect(shown).toEqual(Object.keys(pictures));
    }
  });

  it("has a start time for every spoken word, in order", () => {
    for (const { cards, timings } of Object.values(languages)) {
      for (const card of cards) {
        const starts = timings[card.id]!;
        expect(starts).toHaveLength(spokenWords(cardSpeech(card)).length);
        expect(starts).toEqual([...new Set(starts)].sort((a, b) => a - b));
      }
    }
  });

  it("has audio for every card and a meaning for every word", async () => {
    for (const [lang, { cards, translations, audio, meanings: src }] of Object.entries(languages)) {
      for (const card of cards) expect(existsSync(`public${audio[card.id]}`)).toBe(true);

      const meanings = JSON.parse(await readFile(`public${src}`, "utf8")) as Meanings;
      const originals = chapter.blocks.flatMap((b) => (b.type === "p" ? b.sentences.map((s) => s.text) : []));
      const missing = [
        ...translations.flatMap((t) => wordsIn(t.text, lang)).filter((w) => !meanings[lang as LanguageCode]?.[wordKey(w.text)]),
        ...originals.flatMap((text) => wordsIn(text, "en")).filter((w) => !meanings.en?.[wordKey(w.text)]),
      ];
      expect(missing).toEqual([]);
    }
  });
});
