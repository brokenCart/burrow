import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { getBook, PDF_FILE, saveBook } from "@/lib/db";
import { readChapter } from "@/lib/read-chapter";
import type { Book } from "@/lib/types";

/** Stands in for pdf.js: parts of at most 8 pages, each holding the numbers of its pages. */
vi.mock("@/lib/pdf/open", () => ({
  cutPages: async (_: ArrayBuffer, [first, last]: [number, number]) => {
    const parts = [];
    for (let at = first; at <= last; at += 8) {
      const numbers = Array.from({ length: Math.min(8, last - at + 1) }, (_, i) => at + i);
      parts.push({ pages: numbers.length, data: new TextEncoder().encode(numbers.join(" ")) });
    }
    return parts;
  },
}));
afterEach(() => vi.unstubAllGlobals());

it("keeps the pages that were read before a failure, and goes on after them", async () => {
  const book: Book = {
    id: "b1", title: "Book", sourceLang: "en",
    chapters: [{ id: "c1", title: "", pages: [5, 24], unread: true, blocks: [] }],
  };
  await saveBook(book, new Map([[PDF_FILE, new Blob(["pdf"])]]));

  const sent: string[] = [];
  let failAt = 2;
  vi.stubGlobal("fetch", async (_: string, { body }: { body: string }) => {
    if (sent.length + 1 === failAt) return Response.json({ problem: "readerLimit" }, { status: 429 });
    const numbers = atob(JSON.parse(body).pdf);
    sent.push(numbers);
    return Response.json({ pages: numbers.split(" ").map((n) => [{ tag: "paragraph", text: `This is what page ${n} says.` }]) });
  });

  await expect(readChapter(book, book.chapters[0]!)).rejects.toMatchObject({ why: { problem: "readerLimit" } });
  expect((await getBook("b1"))!.book.chapters[0]).toMatchObject({ unread: true, blocks: [], partlyRead: { last: 12 } });

  failAt = 0;
  // The screen still has the chapter as it was before.
  const [chapter] = (await readChapter(book, book.chapters[0]!)).chapters;
  expect(sent.join(" ")).toBe(Array.from({ length: 20 }, (_, i) => i + 5).join(" "));
  const text = chapter!.blocks.map((block) => (block.type === "p" ? block.sentences.map((s) => s.text).join(" ") : ""));
  expect(text).toEqual(Array.from({ length: 20 }, (_, i) => `This is what page ${i + 5} says.`));
  expect(chapter).not.toHaveProperty("unread");
  expect(chapter).not.toHaveProperty("partlyRead");
});
