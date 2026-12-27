import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "@/lib/db";
import { batchesOf, cardsToRead, isComplete, makeNext, originalAddress, progressOf, sectionsOf } from "@/lib/make-chapter";
import type { Book, Chapter } from "@/lib/types";

/** A chapter with paragraphs of these many sentences. */
const chapterOf = (...paragraphs: number[]): Chapter => ({
  id: "c1",
  title: "One",
  blocks: paragraphs.map((count, p) => ({
    type: "p",
    id: `c1-p${p + 1}`,
    sentences: Array.from({ length: count }, (_, s) => ({ id: `c1-p${p + 1}-s${s + 1}`, text: `Sentence ${s}.` })),
  })),
});
const bookOf = (chapter: Chapter): Book => ({ id: "b1", title: "Test", sourceLang: "en", chapters: [chapter] });

type Sent = { sentences: { id: string }[]; before?: { translation?: string }[] };
const calls: { route: string; body: Sent }[] = [];
let failOn: ((route: string, count: number) => boolean) | undefined;
/** Answers the next request for cards with one for every ten sentences, except these. */
let loseCards: number[] | undefined;

beforeEach(async () => {
  await db.closeDb();
  globalThis.indexedDB = new IDBFactory();
  calls.length = 0;
  failOn = undefined;
  loseCards = undefined;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const route = url.split("/").at(-1)!;
    const body = JSON.parse(String(init.body)) as Sent;
    calls.push({ route, body });
    if (failOn?.(route, calls.length)) return Response.json({ problem: "readerLimit" }, { status: 429 });
    const ids = body.sentences.map((s) => s.id);
    if (route === "cards" && loseCards) {
      const lost = loseCards;
      loseCards = undefined;
      const scenes = Array.from({ length: Math.ceil(ids.length / 10) }, (_, i) => ids.slice(i * 10, i * 10 + 10));
      const cards = scenes.map((scene) => ({ id: `${scene[0]}-card`, chapterId: "c1", sentenceIds: scene, headline: "h", body: "b" }));
      return Response.json({ cards: cards.filter((_, i) => !lost.includes(i)), why: { problem: "sarvam" } });
    }
    return Response.json(
      route === "translate"
        ? { translations: ids.map((id) => ({ sentenceId: id, lang: "hi", text: `हिन्दी ${id}` })) }
        : { cards: [{ id: `${ids[0]}-card`, chapterId: "c1", sentenceIds: ids, headline: "h", body: "b" }] },
    );
  });
});

describe("sectionsOf and batchesOf", () => {
  it("keeps every sentence once, in order, within the sizes the server accepts", () => {
    for (const shape of [[3], [100], [19, 2, 40, 1, 1, 7], Array(60).fill(1) as number[]]) {
      const chapter = chapterOf(...shape);
      const sections = sectionsOf(chapter);
      const ids = chapter.blocks.flatMap((b) => (b.type === "p" ? b.sentences : [])).map((s) => s.id);
      expect(sections.flat().map((s) => s.id)).toEqual(ids);
      for (const section of sections) {
        expect(section.length).toBeLessThanOrEqual(40);
        expect(batchesOf(section).flat()).toEqual(section);
        for (const batch of batchesOf(section)) expect(batch.length).toBeLessThanOrEqual(12);
      }
    }
  });

  it("starts a new batch before the text gets too long", () => {
    const long = (id: string) => ({ id, text: "x".repeat(1500) });
    expect(batchesOf([long("a"), long("b"), { id: "c", text: "x" }]).map((b) => b.length)).toEqual([1, 2]);
  });
});

describe("makeNext", () => {
  it("prepares one part at a time until the chapter is complete, and then asks for nothing", async () => {
    const chapter = chapterOf(20, 20);
    const book = bookOf(chapter);
    const first = await makeNext(book, chapter, "hi");
    expect(first.cards).toHaveLength(1);
    expect(isComplete(chapter, first)).toBe(false);
    const second = await makeNext(book, chapter, "hi");
    expect(isComplete(chapter, second)).toBe(true);
    // The second part sees how the first one was translated.
    expect(calls.findLast((c) => c.route === "translate")!.body.before!.every((s) => s.translation)).toBe(true);
    const count = calls.length;
    await makeNext(book, chapter, "hi");
    expect(calls).toHaveLength(count);
  });

  it("does not pay twice when two screens ask at once", async () => {
    const chapter = chapterOf(5);
    await Promise.all([makeNext(bookOf(chapter), chapter, "hi"), makeNext(bookOf(chapter), chapter, "hi")]);
    expect(calls.map((c) => c.route)).toEqual(["translate", "cards"]);
  });

  it("goes on from where it stopped, and says why it stopped", async () => {
    const chapter = chapterOf(20);
    const book = bookOf(chapter);
    failOn = (route) => route === "cards";
    await expect(makeNext(book, chapter, "hi")).rejects.toMatchObject({ why: { problem: "readerLimit" } });
    failOn = undefined;
    calls.length = 0;
    await makeNext(book, chapter, "hi");
    expect(calls.map((c) => c.route)).toEqual(["cards"]);
  });

  it("keeps the cards that worked when one fails, and pays only for the missing one", async () => {
    const chapter = chapterOf(30);
    const book = bookOf(chapter);
    loseCards = [1];
    await expect(makeNext(book, chapter, "hi")).rejects.toMatchObject({ why: { problem: "sarvam" } });
    const kept = (await db.getChapter("b1", "c1", "hi"))!;
    expect(kept.cards.map((card) => card.id)).toEqual(["c1-p1-s1-card", "c1-p1-s21-card"]);
    // The one after the gap waits its turn.
    expect(cardsToRead(chapter, kept.cards).map((card) => card.id)).toEqual(["c1-p1-s1-card"]);
    expect(progressOf(chapter, kept)).toBe("partly");

    calls.length = 0;
    const result = await makeNext(book, chapter, "hi");
    expect(calls.map((c) => [c.route, c.body.sentences.length])).toEqual([["cards", 10]]);
    expect(cardsToRead(chapter, result.cards).map((card) => card.id)).toEqual(["c1-p1-s1-card", "c1-p1-s11-card", "c1-p1-s21-card"]);
    expect(isComplete(chapter, result)).toBe(true);
  });

  it("does not translate a book that is already in the reader's language", async () => {
    const chapter = chapterOf(5);
    const { translations } = await makeNext(bookOf(chapter), chapter, "en");
    expect(calls.map((c) => c.route)).toEqual(["cards"]);
    expect(translations[0]!.text).toBe("Sentence 0.");
  });
});

describe("progressOf", () => {
  const chapter = chapterOf(20, 20);
  const card = (ids: string[]) => ({ id: `${ids[0]}-card`, chapterId: "c1", sentenceIds: ids, headline: "h", body: "b" });
  const [first, second] = sectionsOf(chapter).map((section) => card(section.map((s) => s.id)));

  it("tells apart chapters with no cards, some cards and all of them", () => {
    expect(progressOf(chapter, undefined)).toBe("none");
    expect(progressOf(chapter, { cards: [], translations: [{ sentenceId: "c1-p1-s1", lang: "hi", text: "x" }] })).toBe("none");
    expect(progressOf(chapter, { cards: [first!], translations: [] })).toBe("partly");
    expect(progressOf(chapter, { cards: [first!, second!], translations: [] })).toBe("ready");
  });
});

describe("originalAddress", () => {
  const chapter = chapterOf(2, 2);
  const book = bookOf(chapter);
  const card = { id: "one", chapterId: "c1", headline: "", body: "", sentenceIds: ["c1-p1-s1", "c1-p1-s2"] };

  it("opens the chapter in the book's language, at the top if nothing has been made", () => {
    expect(originalAddress("/feed", book, chapter, [], "hi")).toBe("/feed/read?in=en");
    expect(originalAddress("/feed", book, chapter, [], "en")).toBe("/feed/read");
  });

  it("goes on after the last card", () => {
    expect(originalAddress("/feed", book, chapter, [card], "hi")).toBe("/feed/read?in=en#c1-p2-s1");
  });
});
