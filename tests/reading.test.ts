import { describe, expect, it } from "vitest";
import { ALICE_CHAPTERS } from "@/lib/alice";
import { cardOfParagraph, emphasisPieces, passageStart, readingUnits } from "@/lib/reading";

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

describe("emphasisPieces", () => {
  it("marks only the emphasised words and loses nothing", () => {
    expect(emphasisPieces({ id: "a", text: "so very odd", emphasis: [[3, 7]] })).toEqual([
      { text: "so ", emphasised: false },
      { text: "very", emphasised: true },
      { text: " odd", emphasised: false },
    ]);
  });
});

describe.each(Object.values(ALICE_CHAPTERS))("Alice chapter $number", ({ chapter, pictures, languages }) => {
  it("has a picture file entry for every illustration", () => {
    const ids = chapter.blocks.filter((b) => b.type === "img").map((b) => b.id);
    expect(Object.keys(pictures)).toEqual(ids);
  });

  it("links every card to a real paragraph, and back to a card", () => {
    const paragraphs = new Set(chapter.blocks.filter((b) => b.type === "p").map((b) => b.id));
    for (const { cards } of Object.values(languages)) {
      for (const card of cards) {
        expect(paragraphs).toContain(passageStart(card));
        expect(cardOfParagraph(cards, passageStart(card))).toBe(card);
      }
      for (const id of paragraphs) expect(cardOfParagraph(cards, id)).toBeDefined();
    }
  });
});
