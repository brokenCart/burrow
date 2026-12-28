import { describe, expect, it } from "vitest";
import { chapterNames, isSameTitle, namesOfChapters } from "@/lib/chapter-names";
import { withHeading } from "@/lib/heading";
import type { Chapter } from "@/lib/types";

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

  it("knows headings that are only a number", () => {
    expect(chapterNames(["Prologue", "1", "2."])).toEqual([{ title: "Prologue" }, { number: 1, title: "" }, { number: 2, title: "" }]);
    expect(chapterNames(["I", "II", "The Road"])).toEqual([{ number: 1, title: "" }, { number: 2, title: "" }, { title: "The Road" }]);
    expect(chapterNames(["ముందుమాట", "1. జననం", "2. బాల్యం"])).toEqual([{ title: "ముందుమాట" }, { number: 1, title: "జననం" }, { number: 2, title: "బాల్యం" }]);
    expect(chapterNames(["I. A Scandal in Bohemia", "II. The Red-Headed League"])[1]).toEqual({ number: 2, title: "The Red-Headed League" });
    expect(chapterNames(["೧.ಅಕಾಲದ ಅನರ್ಥ", "೨.ಬಲಿತ ದುಗುಡು"])[1]).toEqual({ number: 2, title: "ಬಲಿತ ದುಗುಡು" });
    // In a book with many plays, a few numbers say nothing about the acts.
    expect(chapterNames(["1", "2", "Act I", "Act II", "Act III"])[2]).toEqual({ number: 3, title: "Act I" });
    // One is more likely a title, and so are years.
    expect(chapterNames(["The Storm", "I"])).toEqual([{ number: 1, title: "The Storm" }, { number: 2, title: "I" }]);
    expect(chapterNames(["1914", "1915"])).toEqual([{ number: 1, title: "1914" }, { number: 2, title: "1915" }]);
  });

  it("counts the chapters of a book that has no numbers", () => {
    expect(chapterNames(["The Storm", ""])).toEqual([{ number: 1, title: "The Storm" }, { number: 2, title: "" }]);
  });
});

describe("namesOfChapters", () => {
  const chapter = (title: string, ...lines: string[]): Chapter => ({
    id: "c1", title, blocks: lines.map((text, i) => ({ type: "p", id: `c1-p${i + 1}`, sentences: [{ id: `c1-p${i + 1}-s1`, text }] })),
  });

  it("names a part once, and each chapter by the line it opens with", () => {
    expect(
      namesOfChapters([
        chapter("Measures", "A short line"),
        withHeading(chapter("The Flood - Chapter 1", "** The Festival**", "It rained.")),
        withHeading(chapter("The Flood - Chapter 2", "**“The Ferry!”**", "It rained.")),
        chapter("The Storm - Chapter 1", "The Boat Girl", "It blew."),
        chapter("The Storm - Chapter 2", "A Marsh", "It blew."),
        chapter("Afterword", "Thank you."),
      ]),
    ).toEqual([
      { title: "Measures" },
      { number: 1, title: "The Festival", part: "The Flood" },
      { number: 2, title: "“The Ferry!”", part: "The Flood" },
      { number: 1, title: "The Boat Girl", part: "The Storm" },
      { number: 2, title: "A Marsh", part: "The Storm" },
      { title: "Afterword" },
    ]);
  });

  it("shows only the numbers when the chapters open with the story itself", () => {
    const names = namesOfChapters([
      chapter("The Flood - Chapter 1", "It rained all night."), chapter("The Flood - Chapter 2", "“Run”"), chapter("The Flood - Chapter 3", "And then"),
    ]);
    expect(names.map(({ number, title, part }) => [number, title, part])).toEqual([[1, "", "The Flood"], [2, "", "The Flood"], [3, "", "The Flood"]]);
  });

  it("leaves names alone that no neighbour shares", () => {
    const names = namesOfChapters([chapter("Anna", "A line"), chapter("Ravi", "A line"), chapter("Anna", "A line")]);
    expect(names.map(({ title, part }) => [title, part])).toEqual([["Anna", undefined], ["Ravi", undefined], ["Anna", undefined]]);
  });
});
