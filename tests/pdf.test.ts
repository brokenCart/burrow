import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { addBook, type AddBookError } from "@/lib/add-book";
import { markOnPage, planChapters } from "@/lib/pdf/chapters";
import { pagesToBlocks } from "@/lib/pdf/text";

const plan = (marks: [string, number][], pages: number) =>
  planChapters(marks.map(([title, page]) => ({ title, page })), pages).map(({ title, pages }) => [title, ...pages!]);

describe("planChapters", () => {
  it("keeps the pages after a dedication that nothing else names", () => {
    const plan = (...marks: [string, number][]) => planChapters(marks.map(([title, page]) => ({ title, page })), 60).map(({ title, pages }) => [title, ...pages!]);
    expect(plan(["Dedication", 1], ["Part Two", 31])).toEqual([["", 1, 10], ["", 11, 20], ["", 21, 30], ["Part Two", 31, 45], ["", 46, 60]]);
    expect(plan(["Dedication", 1], ["Part One", 3], ["Index", 41])).toEqual([["Part One", 3, 21], ["", 22, 40]]);
  });

  it("gives each chapter its pages, without the parts that aren't for reading", () => {
    expect(plan([["Contents", 3], ["Chapter 2", 15], ["Chapter 1", 5], ["Copyright", 28]], 30)).toEqual([["Chapter 1", 5, 14], ["Chapter 2", 15, 27]]);
  });

  it("cuts a long chapter, and a book without chapters, into parts that use every page once", () => {
    expect(plan([["The Storm", 1], ["The Road", 46]], 50)).toEqual([["The Storm", 1, 15], ["", 16, 30], ["", 31, 45], ["The Road", 46, 50]]);
    expect(plan([], 25)).toEqual([["", 1, 8], ["", 9, 17], ["", 18, 25]]);
  });

  it("keeps a long beginning that the contents forgot", () => {
    expect(plan([["Chapter 2", 13]], 14)).toEqual([["", 1, 6], ["", 7, 12], ["Chapter 2", 13, 14]]);
  });

  it("names a chapter after itself when its part starts on the same page", () => {
    expect(plan([["Part One", 1], ["Chapter 1", 1], ["Chapter 2", 4]], 6)).toEqual([["Chapter 1", 1, 3], ["Chapter 2", 4, 6]]);
  });

  it("leaves out the title page, but not a book that is one story under its own title", () => {
    const titles = (...marks: [string, number][]) => planChapters(marks.map(([title, page]) => ({ title, page })), 9, "Alice").map((c) => c.title);
    expect(titles(["Alice", 1], ["Chapter 1", 3])).toEqual(["Chapter 1"]);
    expect(titles(["Alice", 1])).toEqual(["Alice"]);
  });

  it("ignores links to pages that aren't there, and marks every chapter as unread", () => {
    expect(plan([["A", 0], ["B", 1], ["C", 99]], 3)).toEqual([["B", 1, 3]]);
    expect(planChapters([], 3)[0]).toMatchObject({ id: "c1", unread: true, blocks: [] });
  });
});

it("finds the page a chapter starts on, but not in a list or a sentence", () => {
  expect(markOnPage("12\nअध्याय 4\nतूफ़ान", 9)).toEqual({ title: "अध्याय 4", page: 9 });
  expect(markOnPage("Contents\nChapter 1\nChapter 2", 2)).toBeUndefined();
  expect(markOnPage("Chapter after chapter went by,\nand", 2)).toBeUndefined();
});

describe("pagesToBlocks", () => {
  const p = (text: string, tag = "paragraph") => ({ tag, text });
  const lines = (...pages: ReturnType<typeof p>[][]) =>
    pagesToBlocks(pages, "c2", "Chapter 1. The Storm", "en").map((b) => (b.type === "p" ? b.sentences.map((s) => s.text).join("|") : ""));

  it("leaves out page numbers, pictures and the chapter's own name", () => {
    expect(lines([p("My Book", "header"), p("The Storm", "section-title"), p("It rained."), p("A boat at sea", "image"), p("12", "page-number")])).toEqual(["It rained."]);
  });

  it("joins a paragraph that goes on over the page, and only that", () => {
    expect(lines([p("It rained. She"), p("9", "page-number")], [p("Head", "header"), p("ran\nhome."), p("Then it")], [p("Later", "headline"), p("stopped.")])).toEqual([
      "It rained. She ran home.", "Then it", "Later", "stopped.",
    ]);
    expect(lines([p("मिला-\nजुला रूप")])).toEqual(["मिला-जुला रूप"]);
    expect(lines([p("A thun-")], [p("derstorm came.")])).toEqual(["A thunderstorm came."]);
  });

  it("numbers sentences as the rest of the app expects", () => {
    const [, second] = pagesToBlocks([[p("One is here now."), p("Two is here now. Three is here now.")]], "c2", "", "en");
    expect(second).toMatchObject({ id: "c2-p2", sentences: [{ id: "c2-p2-s1" }, { id: "c2-p2-s2", text: "Three is here now." }] });
  });
});

it("blames the connection, not the file, when a PDF can't be opened offline", async () => {
  const add = (text: string) => addBook(new File([text], "book.pdf")).catch((error: AddBookError) => error.reason);
  vi.stubGlobal("navigator", { onLine: false, language: "en", platform: "" });
  expect(await add("%PDF-1.7 broken")).toBe("offline");
  expect(await add("not a book")).toBe("unreadable");
  vi.stubGlobal("navigator", { onLine: true, language: "en", platform: "" });
  expect(await add("%PDF-1.7 broken")).toBe("unreadable");
  vi.unstubAllGlobals();
});
