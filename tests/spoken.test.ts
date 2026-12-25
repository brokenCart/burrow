import { describe, expect, it } from "vitest";
import { spokenWords, wordAtTime, wordStarts } from "@/lib/spoken";

const words = (text: string) => spokenWords(text).map(([start, end]) => text.slice(start, end));

describe("spokenWords", () => {
  it("leaves out punctuation and keeps joined words together", () => {
    expect(words("“हाय! मैं बीचों-बीच हूँ?”\nवह गई।")).toEqual(["हाय", "मैं", "बीचों-बीच", "हूँ", "वह", "गई"]);
  });
});

describe("wordStarts", () => {
  it("follows words that were split or spelled differently", () => {
    const heard = [
      { text: "एलिस", start: 1, end: 1.4 },
      { text: "बैठे", start: 2, end: 2.4 },
      { text: "बैठे", start: 2.5, end: 2.9 },
      { text: "थकी।", start: 3, end: 3.4 },
    ];
    expect(wordStarts("ऐलिस बैठे-बैठे थकी।", heard, 4)).toEqual([1, 2, 3]);
  });

  it("places a word that was missed or not timed between its neighbours", () => {
    const heard = [
      { text: "वह", start: 1, end: 1.2 },
      { text: "10", start: 2, end: 2.2 },
      { text: "इंच", start: null, end: null },
      { text: "की", start: 4, end: 4.2 },
    ];
    expect(wordStarts("वह दस इंच की", heard, 5)).toEqual([1, 2, 3, 4]);
  });

  it("gives every word its own moment when two were heard at once", () => {
    const heard = [
      { text: "opens", start: 1, end: 1.4 },
      { text: "a", start: 2.001, end: 2.004 },
      { text: "small", start: 2.004, end: 2.5 },
      { text: "door", start: 3, end: 3.4 },
    ];
    expect(wordStarts("opens a small door", heard, 4)).toEqual([1, 2, 2.5, 3]);
  });
});

describe("wordAtTime", () => {
  it("stays on a word until the next one starts", () => {
    expect([0, 0.5, 1.9, 2, 9].map((time) => wordAtTime([0.5, 2], time))).toEqual([-1, 0, 0, 1, 1]);
  });
});
