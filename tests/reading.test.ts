import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { ALICE_CHAPTERS } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";
import type { Block } from "@/lib/types";
import { cardPassage, pieces, readingUnits, textSoFar } from "@/lib/reading";
import { cardSpeech, MAX_SPOKEN, spokenWords } from "@/lib/spoken";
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

describe("a chapter that is still being made", () => {
  const p = (id: string, count: number): Block => ({
    type: "p",
    id,
    sentences: Array.from({ length: count }, (_, i) => ({ id: `${id}-s${i + 1}`, text: "." })),
  });
  const blocks: Block[] = [p("p1", 1), { type: "img", id: "i1", src: "" }, p("p2", 3), { type: "img", id: "i2", src: "" }, p("p3", 1)];
  const shown = (...sentenceIds: string[]) =>
    textSoFar(blocks, [{ sentenceIds }]).map((b) => (b.type === "p" ? b.sentences.map((s) => s.id).join(" ") : b.id));

  it("ends where the cards do, even in the middle of a paragraph", () => {
    expect(shown("p1-s1", "p2-s1", "p2-s2")).toEqual(["p1-s1", "i1", "p2-s1 p2-s2"]);
  });
  it("is the whole text once the cards cover all of it", () => {
    expect(shown("p1-s1", "p2-s1", "p2-s2", "p2-s3", "p3-s1")).toEqual(["p1-s1", "i1", "p2-s1 p2-s2 p2-s3", "i2", "p3-s1"]);
  });
  it("is empty before the first card, apart from a picture at the start", () => {
    expect(shown()).toEqual([]);
  });
});

describe("cardPassage", () => {
  const p = (id: string, count: number): Block => ({
    type: "p",
    id,
    sentences: Array.from({ length: count }, (_, i) => ({ id: `${id}-s${i + 1}`, text: "." })),
  });
  const blocks: Block[] = [p("p1", 3), { type: "img", id: "i1", src: "" }, p("p2", 2), p("p3", 1)];
  const shown = (...sentenceIds: string[]) =>
    cardPassage(blocks, { sentenceIds }).map((b) => (b.type === "p" ? b.sentences.map((s) => s.id).join(" ") : b.id));

  it("has only the card's own sentences, even when it starts or ends inside a paragraph", () => {
    expect(shown("p1-s2")).toEqual(["p1-s2", "i1"]);
    expect(shown("p1-s3", "p2-s1")).toEqual(["p1-s3", "i1", "p2-s1"]);
    expect(shown("p2-s2", "p3-s1")).toEqual(["p2-s2", "p3-s1"]);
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

  it("shows every picture once across the cards' own texts", () => {
    const passages = languages.hi!.cards.flatMap((card) => cardPassage(chapter.blocks, card));
    expect(passages.filter((b) => b.type === "img").map((b) => b.id)).toEqual(Object.keys(pictures));
  });

  it("has cards that cover every sentence once, the same ones in each language", () => {
    const all = chapter.blocks.flatMap((b) => (b.type === "p" ? b.sentences.map((s) => s.id) : []));
    for (const { cards } of Object.values(languages)) {
      expect(cards.flatMap((card) => card.sentenceIds)).toEqual(all);
      expect(cards.map(({ id, sentenceIds }) => [id, sentenceIds])).toEqual(
        languages.hi!.cards.map(({ id, sentenceIds }) => [id, sentenceIds]),
      );
    }
  });

  it("reads a very long card aloud up to the last whole word that fits", () => {
    const speech = cardSpeech({ headline: "Hello", body: "word ".repeat(200) });
    expect(speech.length).toBeLessThanOrEqual(MAX_SPOKEN);
    expect(speech).toMatch(/^Hello\nword .* word$/);
    expect(cardSpeech({ headline: "अ".repeat(700), body: "" })).toHaveLength(MAX_SPOKEN);
    expect(cardSpeech({ headline: "Hello", body: "One. Two." })).toBe("Hello\nOne. Two.");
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
