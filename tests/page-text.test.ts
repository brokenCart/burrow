import { describe, expect, it } from "vitest";
import { barTop, nearestWord, partsBetween } from "@/lib/page-text";

const screen = { top: 110, bottom: 800 };

describe("barTop", () => {
  it("goes above the selection, clear of its handle", () => {
    expect(barTop({ top: 400, bottom: 430 }, screen)).toBe(338);
  });

  it("goes below the first lines, where the header would cover it", () => {
    expect(barTop({ top: 130, bottom: 160 }, screen)).toBe(178);
    expect(barTop({ top: 60, bottom: 160 }, screen)).toBe(178);
  });

  it("stays on the screen when the selection fills it", () => {
    expect(barTop({ top: 50, bottom: 900 }, screen)).toBe(740);
  });
});

describe("following a finger", () => {
  const word = (sentenceId: string, start: number, left: number, top: number) => ({
    sentenceId, sentenceLength: 8, start, end: start + 3, boxes: [{ left, right: left + 30, top, bottom: top + 30 }],
  });
  const words = [word("a", 0, 0, 0), word("a", 4, 40, 0), word("b", 0, 0, 34), word("b", 4, 40, 34)];

  it("finds the nearest word on the nearest line", () => {
    expect(nearestWord(words, 50, 10)).toBe(1);
    expect(nearestWord(words, 300, 45)).toBe(3);
    expect(nearestWord(words, -20, 400)).toBe(2);
    expect(nearestWord([], 0, 0)).toBe(-1);
  });

  it("selects from one word to the other in either direction, with the full stop between sentences", () => {
    const parts = [{ sentenceId: "a", start: 4, end: 8 }, { sentenceId: "b", start: 0, end: 3 }];
    expect(partsBetween(words, 1, 2)).toEqual(parts);
    expect(partsBetween(words, 2, 1)).toEqual(parts);
  });
});
