import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { JSDOM } from "jsdom";
import JSZip from "jszip";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addBook, readAgain } from "@/lib/add-book";
import * as db from "@/lib/db";
import { READER } from "@/lib/epub/reader";
import { movesBetween } from "@/lib/move-book";
import type { Book, Card, Chapter } from "@/lib/types";
import { needsFile } from "@/lib/use-books";

/** Each string is a chapter, and each line of it a paragraph of one sentence. */
const bookOf = (...chapters: string[]): Book => ({
  id: "b1",
  title: "Test",
  sourceLang: "en",
  chapters: chapters.map((lines, c): Chapter => ({
    id: `c${c + 1}`,
    title: `Chapter ${c + 1}`,
    blocks: lines.split("\n").map((text, p) =>
      text.startsWith("[")
        ? { type: "img", id: `c${c + 1}-i${p + 1}`, src: text }
        : { type: "p", id: `c${c + 1}-p${p + 1}`, sentences: [{ id: `c${c + 1}-p${p + 1}-s1`, text }] },
    ),
  })),
});
const card = (chapterId: string, paragraphs: number[], more: Partial<Card> = {}): Card => {
  const sentenceIds = paragraphs.map((p) => `${chapterId}-p${p}-s1`);
  return { id: `${sentenceIds[0]}-card`, chapterId, sentenceIds, headline: "h", body: "b", ...more };
};

// The licence is gone, the first chapter begins earlier, and the second is now two.
const before = bookOf("Licence.\nRights.", "He left.\nYes.\n[a.jpg]\nHe came back.", "It rained.\nYes.\nIt was dark.\nShe slept.");
const after = bookOf("At first he waited.\nHe left.\nYes.\n[a.jpg]\nHe came back.", "It rained.\nYes.", "It was dark.\nShe slept.");
const moves = movesBetween(before, after);

describe("movesBetween", () => {
  it("finds the same sentences, also those that are there twice", () => {
    expect(["c1-p1-s1", "c2-p1-s1", "c2-p2-s1", "c3-p2-s1", "c3-p4-s1"].map(moves.sentence)).toEqual([
      undefined, "c1-p2-s1", "c1-p3-s1", "c2-p2-s1", "c3-p2-s1",
    ]);
  });

  it("moves cards with their pictures, and lets go of one whose passage is no longer in one piece", () => {
    const made = moves.result({ translations: [], cards: [card("c2", [1, 2, 4], { imageId: "c2-i3" })] });
    expect(made.get("c1")!.cards).toEqual([card("c1", [2, 3, 5], { imageId: "c1-i4" })]);
    expect(moves.result({ translations: [], cards: [card("c3", [2, 3])] }).size).toBe(0);
  });

  it("changes addresses, or gives the chapter or the book if the place is gone", () => {
    expect(moves.address("/book/b1/c2#c2-p2-s1-card")).toBe("/book/b1/c1#c1-p3-s1-card");
    expect(moves.address("/book/b1/c3/read?in=hi#c3-p4-s1")).toBe("/book/b1/c3/read?in=hi#c3-p2-s1");
    expect(moves.address("/book/b1/c3/c3-p1-s1-card?in=hi")).toBe("/book/b1/c2/c2-p1-s1-card?in=hi");
    expect(moves.address("/book/b1/c2")).toBe("/book/b1/c1");
    expect(moves.address("/book/b1/c1#c1-p1-s1-card")).toBe("/book/b1");
    expect(moves.address("/book/b1")).toBe("/book/b1");
  });

  it("keeps a chapter finished if hardly anything in it is new", () => {
    expect(moves.finished(["c2", "c3"])).toEqual(["c2", "c3"]);
  });
});

describe("adding a book that is here already", () => {
  const dom = new JSDOM().window;
  const file = async (lang = "en", source = "", more = "") => {
    const zip = new JSZip();
    zip.file("META-INF/container.xml", `<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="b.opf"/></rootfiles></container>`);
    zip.file("b.opf", `<package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Test</dc:title><dc:language>${lang}</dc:language><dc:source>${source}</dc:source></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="z" href="z.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="z"/></spine></package>`);
    zip.file("a.xhtml", "<html><body><h1>The Road</h1><p>At first he waited.</p><p>He left.</p><p>He came back.</p></body></html>");
    zip.file("z.xhtml", `<html><body><h1>The Sea</h1><p>It rained.</p>${more}</body></html>`);
    return new File([await zip.generateAsync({ type: "arraybuffer" })], "b.epub");
  };

  beforeEach(async () => {
    vi.stubGlobal("DOMParser", dom.DOMParser);
    await db.closeDb();
    globalThis.indexedDB = new IDBFactory();
  });

  it("reads it again, and moves everything that was made for it", async () => {
    const epub = await file();
    const id = await addBook(epub);
    const now = (await db.getBook(id))!.book;
    // As an older Burrow read it: without the first sentence, and with a licence before it.
    const old = { ...bookOf("Licence.", "He left.\nHe came back.", "It rained."), id };
    await db.replaceBook(now, old, new Map(), movesBetween(now, old));
    await db.addToChapter([id, "c2", "hi"], { translations: [{ sentenceId: "c2-p1-s1", lang: "hi", text: "वह गया।" }], cards: [card("c2", [1, 2])] });
    await db.saveMeaning([id, "c2-p1-s1", "hi", "left"], { text: "went" });
    const passage = { bookId: id, lang: "hi" as const, text: "t", sourceLang: "en" as const, original: "o" };
    await db.savePassage({ ...passage, sentenceIds: ["c2-p2-s1"], href: `/book/${id}/c2/read?in=hi#c2-p2-s1` });
    await db.savePassage({ ...passage, sentenceIds: ["c1-p1-s1"], href: `/book/${id}/c1/read?in=hi#c1-p1-s1` });

    expect(await addBook(epub)).toBe(id);
    expect((await db.getBook(id))!.book).toEqual(now);
    expect(await db.getChapter(id, "c1", "hi")).toEqual({
      translations: [{ sentenceId: "c1-p2-s1", lang: "hi", text: "वह गया।" }], cards: [card("c1", [2, 3])],
    });
    expect(await db.getChapter(id, "c2", "hi")).toBeUndefined();
    expect(await db.getMeaning(id, "c1-p2-s1", "hi", "left")).toEqual({ text: "went" });
    expect((await db.listPassages()).map(({ href }) => href).sort()).toEqual([`/book/${id}`, `/book/${id}/c1/read?in=hi#c1-p3-s1`]);
  });

  it("puts right a language that was read wrongly, and keeps the one that the reader chose", async () => {
    const epub = await file();
    const id = await addBook(epub);
    const { book } = (await db.getBook(id))!;
    await db.saveBook({ ...book, sourceLang: "hi" }, new Map());
    await addBook(epub);
    expect((await db.getBook(id))!.book.sourceLang).toBe("en");

    const unknown = await file("");
    await expect(addBook(unknown)).rejects.toMatchObject({ reason: "unknownLanguage" });
    const chosen = await addBook(unknown, "ta");
    expect(await addBook(unknown)).toBe(chosen);
    expect((await db.getBook(chosen))!.book.sourceLang).toBe("ta");
  });

  it("is read again from the file that was kept when Burrow reads better, once even if asked twice", async () => {
    const epub = await file();
    const id = await addBook(epub);
    const now = (await db.getBook(id))!;
    expect(now.readBy).toBe(READER);
    expect((await db.getImage(id, db.EPUB_FILE))?.size).toBe(epub.size);
    expect(await readAgain(now)).toBeUndefined();

    const old = { ...bookOf("Licence.", "He left.\nHe came back.", "It rained."), id };
    const kept = new Map([[db.EPUB_FILE, new Blob([await epub.arrayBuffer()])]]);
    await db.replaceBook(now.book, old, kept, movesBetween(now.book, old), READER + 1);
    await db.addToChapter([id, "c2", "hi"], { cards: [card("c2", [1, 2])] });
    const stored = (await db.getBook(id))!;
    const [moves, same] = await Promise.all([readAgain(stored), readAgain(stored)]);
    expect(same).toBe(moves);
    expect(moves!.address(`/book/${id}/c2#c2-p2-s1-card`)).toBe(`/book/${id}/c1#c1-p3-s1-card`);
    expect(await db.getBook(id)).toEqual(now);
    expect((await db.getChapter(id, "c1", "hi"))!.cards).toEqual([card("c1", [2, 3])]);
    // Another tab that still has the old copy must not move everything a second time.
    await expect(db.replaceBook(old, now.book, new Map(), movesBetween(old, now.book))).rejects.toThrow();
    expect((await db.getChapter(id, "c1", "hi"))!.cards).toEqual([card("c1", [2, 3])]);
  });

  it("isn't added if its chapters are missing, but stays as it is if it was added before Burrow could tell", async () => {
    const site = "https://en.wikisource.org/wiki/Test";
    const links = Array.from({ length: 8 }, (_, i) => `<li><a href="${site}/${i}">Part ${i}</a></li>`).join("");
    const epub = await file("en", site, `<ol>${links}</ol>`);
    await expect(addBook(epub)).rejects.toMatchObject({ reason: "noText" });

    const old = bookOf("Part 1");
    await db.saveBook(old, new Map([[db.EPUB_FILE, new Blob([await epub.arrayBuffer()])]]), READER + 1);
    expect(await readAgain((await db.getBook(old.id))!)).toBeUndefined();
    expect(await db.getBook(old.id)).toMatchObject({ book: old, readBy: READER });
  });

  it("asks for the file of a book that came before files were kept, until it is added", async () => {
    const epub = await file();
    const id = await addBook(epub);
    const { book } = (await db.getBook(id))!;
    await db.saveBook(book, new Map());
    expect(needsFile((await db.getBook(id))!)).toBe(true);
    await addBook(epub);
    expect(needsFile((await db.getBook(id))!)).toBe(false);
    expect(await db.getImage(id, db.EPUB_FILE)).toBeDefined();
    expect(needsFile({ book: { ...book, id: "shelf-tuntuni" }, addedAt: 1 })).toBe(false);
  });

  it("changes nothing if the book is read as before", async () => {
    const epub = await file();
    const id = await addBook(epub);
    await db.addToChapter([id, "c1", "hi"], { cards: [card("c1", [1])] });
    const [book, chapter] = [await db.getBook(id), await db.getChapter(id, "c1", "hi")];
    await addBook(epub);
    expect([await db.getBook(id), await db.getChapter(id, "c1", "hi")]).toEqual([book, chapter]);
  });
});
