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

  it("counts the chapters of a book that has no numbers", () => {
    expect(chapterNames(["The Storm", ""])).toEqual([{ number: 1, title: "The Storm" }, { number: 2, title: "" }]);
  });
});
