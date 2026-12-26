import { describe, expect, it } from "vitest";
import { chapterNames, isSameTitle } from "@/lib/chapter-names";

it("sees through capitals and punctuation when it compares titles", () => {
  expect(isSameTitle("THE TALE OF PETER RABBIT", "The Tale of Peter Rabbit.")).toBe(true);
  expect(isSameTitle("The Wolf", "The Wolves")).toBe(false);
  expect(isSameTitle("", "…")).toBe(false);
});

describe("chapterNames", () => {
  it("keeps the book's own numbers, and gives the introduction none", () => {
    expect(chapterNames(["Introduction", "Chapter I The Cyclone", "CHAPTER IX. The Queen", "Chapter 24: Home"])).toEqual([
      { title: "Introduction" },
      { number: 1, title: "The Cyclone" },
      { number: 9, title: "The Queen" },
      { number: 24, title: "Home" },
    ]);
    expect(chapterNames(["Chapter XIV", "Chapter XL"]).map((name) => name.number)).toEqual([14, 40]);
  });

  it("does not add a second number to one it can't read", () => {
    expect(chapterNames(["Chapter One", "Chapter Ivy"])).toEqual([{ title: "Chapter One" }, { title: "Chapter Ivy" }]);
  });

  it("reads numbers in every language, and in their own digits", () => {
    const numbers = (headings: string[]) => chapterNames(headings).map(({ number, title }) => [number, title]);
    // The book this comes from has no part 8.
    expect(numbers(["भाग 7", "भाग 9", "भाग १०"])).toEqual([[7, ""], [9, ""], [10, ""]]);
    expect(numbers(["अध्याय २: रास्ता", "অধ্যায় ১২", "பகுதி 3", "ಅಧ್ಯಾಯ ೪೫"])).toEqual([[2, "रास्ता"], [12, ""], [3, ""], [45, ""]]);
  });

  it("finds the number after the name of a part, which starts again in each part", () => {
    expect(chapterNames(["அளவுகள்", "புது வெள்ளம் - அத்தியாயம் 57", "சுழற்காற்று - அத்தியாயம் 1", "The Flood: Chapter IV"])).toEqual([
      { title: "அளவுகள்" },
      { number: 57, title: "புது வெள்ளம்" },
      { number: 1, title: "சுழற்காற்று" },
      { number: 4, title: "The Flood" },
    ]);
    expect(chapterNames(["The Last Chapter 1"])).toEqual([{ number: 1, title: "The Last Chapter 1" }]);
  });

  it("does not take a sentence for a numbered part", () => {
    expect(chapterNames(["भाग 2 जीवन के"])).toEqual([{ number: 1, title: "भाग 2 जीवन के" }]);
  });

  it("counts the chapters of a book that has no numbers", () => {
    expect(chapterNames(["The Storm", ""])).toEqual([{ number: 1, title: "The Storm" }, { number: 2, title: "" }]);
  });
});
