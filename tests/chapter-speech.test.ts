import { describe, expect, it } from "vitest";
import { ALICE_CHAPTERS } from "@/lib/alice";
import { sentenceAtShare, shareBefore, speechParts } from "@/lib/chapter-speech";

const s = (id: string, text: string) => ({ id, text });

describe("cutting a chapter into recordings", () => {
  it("puts whole sentences together up to the limit", () => {
    expect(speechParts([s("a", "One two."), s("b", "Three."), s("c", "Four five six.")], 16)).toEqual([
      { text: "One two. Three.", sentences: [{ id: "a", start: 0 }, { id: "b", start: 9 }] },
      { text: "Four five six.", sentences: [{ id: "c", start: 0 }] },
    ]);
  });

  it("cuts a sentence that is too long after a comma, or else between words", () => {
    const texts = (text: string, most: number) => speechParts([s("a", text)], most).map((part) => part.text);
    expect(texts("a ship and a sail, then a rope and more", 24)).toEqual(["a ship and a sail,", "then a rope and more"]);
    expect(texts("one two three four", 9)).toEqual(["one two", "three", "four"]);
    expect(texts("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
  });

  it("keeps the earlier cuts when the chapter grows", () => {
    const all = Array.from({ length: 30 }, (_, i) => s(`s${i}`, `Sentence number ${i} is here.`));
    const early = speechParts(all.slice(0, 17), 100);
    expect(speechParts(all, 100).slice(0, early.length - 1)).toEqual(early.slice(0, -1));
  });

  it("leaves out sentences with no text", () => {
    expect(speechParts([s("a", ""), s("b", "Here.")], 20)).toEqual([{ text: "Here.", sentences: [{ id: "b", start: 0 }] }]);
  });

  it("reads all of Alice in every language, once and in order", () => {
    for (const { translations } of Object.values(ALICE_CHAPTERS.c1!.languages)) {
      const parts = speechParts(translations.map(({ sentenceId, text }) => s(sentenceId, text)), 600);
      expect(parts.map(({ text }) => text).join(" ")).toBe(translations.map(({ text }) => text).join(" "));
      expect(Math.max(...parts.map(({ text }) => text.length))).toBeLessThanOrEqual(600);
    }
  });
});

it("finds where a sentence starts, and which one is being read", () => {
  const [part] = speechParts([s("a", "One two."), s("b", "Three.")], 50);
  expect(shareBefore(part!, "a")).toBe(0);
  expect(shareBefore(part!, "b")).toBeCloseTo(9 / 15);
  expect([0, 0.5, 9 / 15, 1].map((share) => sentenceAtShare(part!, share))).toEqual(["a", "a", "b", "b"]);
});
