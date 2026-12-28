import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { openDB } from "idb";
import { beforeEach, describe, expect, it } from "vitest";
import * as db from "@/lib/db";
import type { Book, Card, Translation } from "@/lib/types";

const book = (id: string): Book => ({ id, title: id, sourceLang: "en", chapters: [] });
const translation = (sentenceId: string, text: string): Translation => ({ sentenceId, lang: "hi", text });
const card: Card = { id: "k1", chapterId: "c1", sentenceIds: ["s1"], headline: "h", body: "b" };

beforeEach(async () => {
  await db.closeDb();
  globalThis.indexedDB = new IDBFactory();
});

describe("db", () => {
  it("keeps a book and its images after the app is closed", async () => {
    await db.saveBook(book("b1"), new Map([["a.jpg", new Blob(["picture"])]]));
    await db.closeDb();
    expect((await db.getBook("b1"))?.book).toEqual(book("b1"));
    expect(await (await db.getImage("b1", "a.jpg"))?.text()).toBe("picture");
    expect(await db.listBooks()).toHaveLength(1);
  });

  it("still opens a picture that was kept as a blob, as they were before", async () => {
    await db.saveBook(book("b1"), new Map([["a.jpg", new Blob(["new"], { type: "image/jpeg" })]]));
    const raw = await openDB("burrow");
    await raw.put("images", new Blob(["old"]), ["b1", "b.jpg"]);
    raw.close();
    const [now, before] = await Promise.all([db.getImage("b1", "a.jpg"), db.getImage("b1", "b.jpg")]);
    expect([await now!.text(), now!.type, await before!.text()]).toEqual(["new", "image/jpeg", "old"]);
  });

  it("adds batches to a chapter without changing what is already there", async () => {
    await db.addToChapter(["b1", "c1", "hi"], { translations: [translation("s1", "पहला")] });
    await db.addToChapter(["b1", "c1", "hi"], {
      translations: [translation("s1", "बदला हुआ"), translation("s2", "दूसरा")],
      cards: [card],
    });
    expect(await db.getChapter("b1", "c1", "hi")).toEqual({
      translations: [translation("s1", "पहला"), translation("s2", "दूसरा")],
      cards: [card],
    });
  });

  it("does not lose batches that are saved at the same moment", async () => {
    await Promise.all(
      ["s1", "s2", "s3"].map((id) => db.addToChapter(["b1", "c1", "hi"], { translations: [translation(id, id)] })),
    );
    expect((await db.getChapter("b1", "c1", "hi"))?.translations).toHaveLength(3);
  });

  it("keeps languages apart", async () => {
    await db.addToChapter(["b1", "c1", "hi"], { cards: [card] });
    expect(await db.getChapter("b1", "c1", "ta")).toBeUndefined();
  });

  it("saves meanings and audio", async () => {
    await db.saveMeaning(["b1", "s1", "hi", "वास्कट"], { match: "waistcoat", text: "बिना बाँहों की जैकेट" });
    await db.saveAudio(["hi", "हाय!"], { audio: new Blob(["sound"]), starts: [0.1] });
    expect(await db.getMeaning("b1", "s1", "hi", "वास्कट")).toEqual({
      match: "waistcoat",
      text: "बिना बाँहों की जैकेट",
    });
    expect((await db.getAudio("hi", "हाय!"))?.audio.size).toBe(5);
  });

  it("removes a book with everything made for it, and nothing else", async () => {
    for (const id of ["b1", "b2"]) {
      await db.saveBook(book(id), new Map([["a.jpg", new Blob(["picture"])]]));
      await db.addToChapter([id, "c1", "hi"], { cards: [card] });
      await db.saveMeaning([id, "s1", "hi", "word"], { text: "meaning" });
      await db.addNames(id, "hi", { One: "एक" });
    }
    await db.deleteBook("b1");
    expect([await db.getBook("b1"), await db.getImage("b1", "a.jpg")]).toEqual([undefined, undefined]);
    expect([await db.getChapter("b1", "c1", "hi"), await db.getMeaning("b1", "s1", "hi", "word")]).toEqual([undefined, undefined]);
    expect([await db.getNames("b1", "hi"), await db.getNames("b2", "hi")]).toEqual([undefined, { One: "एक" }]);
    expect(await db.getChapter("b2", "c1", "hi")).toBeDefined();
    expect(await db.getImage("b2", "a.jpg")).toBeDefined();
  });

  it("removes the recordings of a book's cards and passages, and keeps the others", async () => {
    const paragraph = (...texts: string[]) => ({
      type: "p" as const, id: "c1-p1", sentences: texts.map((text, i) => ({ id: `c1-p1-s${i + 1}`, text })),
    });
    const chapters = [{ id: "c1", title: "One", blocks: [paragraph("She fell down.", "It was dark.")] }];
    await db.saveBook({ ...book("b1"), chapters }, new Map());
    await db.addToChapter(["b1", "c1", "hi"], {
      translations: [translation("c1-p1-s1", "वह गिर गई।"), translation("c1-p1-s2", "अँधेरा था।")],
      cards: [card],
    });
    const clip = { audio: new Blob(["sound"]), starts: [] };
    const own = [["hi", "h\nb"], ["en", "fell down. It was"], ["hi", "गिर गई। अँधेरा"]] as const;
    // The same words in another language are another recording.
    const others = [["hi", "किसी और किताब से"], ["ta", "h\nb"], ["hi", "fell down. It was"]] as const;
    for (const [lang, text] of [...own, ...others]) await db.saveAudio([lang, text], clip);
    await db.deleteBook("b1");
    expect(await Promise.all(own.map(([lang, text]) => db.getAudio(lang, text)))).toEqual([undefined, undefined, undefined]);
    for (const [lang, text] of others) expect(await db.getAudio(lang, text)).toBeDefined();
  });

  it("keeps saved sentences once, newest first, until they are removed", async () => {
    const item = (id: string) => ({
      bookId: "b1", sentenceIds: [id], lang: "hi" as const, text: id, sourceLang: "en" as const, original: id, href: "/",
    });
    await db.savePassage(item("s1"), 1);
    await db.savePassage(item("s2"), 2);
    await db.savePassage(item("s1"), 3);
    expect((await db.listPassages()).map((p) => p.text)).toEqual(["s1", "s2"]);
    await db.deletePassage(item("s1"));
    expect((await db.listPassages()).map((p) => p.text)).toEqual(["s2"]);
  });
});

describe("the reader's words", () => {
  const word = (text: string, more: Partial<db.SavedWord> = {}) => ({
    bookId: "b1", word: text, wordLang: "en" as const, lang: "hi" as const, matchLang: "hi" as const,
    meaning: { text: `the meaning of ${text}` }, sentence: `A ${text}.`, href: "/book/b1/c1/read?in=hi#s1", ...more,
  });

  it("are listed once each, the last one looked up first", async () => {
    await db.saveWord(word("Rabbit"), 1);
    await db.saveWord(word("hole"), 2);
    await db.saveWord(word("rabbit", { sentence: "Another rabbit." }), 3);
    expect((await db.listWords()).map((item) => item.sentence)).toEqual(["Another rabbit.", "A hole."]);
    await db.deleteWord(word("rabbit"));
    expect((await db.listWords()).map((item) => item.word)).toEqual(["hole"]);
  });

  it("go when their book is removed, and the others stay", async () => {
    await db.saveWord(word("one"));
    await db.saveWord(word("two", { bookId: "alice" }));
    await db.deleteBook("b1");
    expect((await db.listWords()).map((item) => item.word)).toEqual(["two"]);
  });

  it("can be kept on a device that had the app before there was a list", async () => {
    await new Promise<void>((done) => {
      const old = indexedDB.open("burrow", 3);
      old.onupgradeneeded = () => {
        for (const name of ["saved", "books", "images", "chapters", "meanings", "audio"]) old.result.createObjectStore(name);
        old.transaction!.objectStore("books").put({ book: book("b1"), addedAt: 1 }, "b1");
      };
      old.onsuccess = () => {
        old.result.close();
        done();
      };
    });
    await db.saveWord(word("one"));
    expect(await db.listWords()).toHaveLength(1);
    expect(await db.listBooks()).toHaveLength(1);
    expect(await db.addNames("b1", "hi", { One: "एक" })).toEqual({ One: "एक" });
  });
});

it("takes the asterisks out of books that were added before, and out of what was made from them", async () => {
  const line = (text: string) => [{ type: "p", id: "c1-p1", sentences: [{ id: "c1-p1-s1", text }] }];
  const stored = (id: string, text: string) => ({ book: { ...book(id), chapters: [{ id: "c1", title: "Part - Chapter 1", blocks: line(text) }] }, addedAt: 1 });
  const result = { translations: [translation("c1-p1-s1", "** त्योहार"), translation("c1-p1-s2", "नगर^(*) में")], cards: [{ ...card, headline: "** त्योहार **" }] };
  await new Promise<void>((done, failed) => {
    const old = indexedDB.open("burrow", 5);
    old.onerror = failed;
    old.onupgradeneeded = () => {
      for (const name of ["books", "images", "chapters", "meanings", "audio", "saved", "words", "names"]) old.result.createObjectStore(name);
      const store = (name: string) => old.transaction!.objectStore(name);
      store("books").put(stored("b1", "** Festival!**"), "b1");
      store("books").put(stored("b2", "Plain"), "b2");
      store("chapters").put(result, ["b1", "c1", "hi"]);
      store("chapters").put(result, ["b2", "c1", "hi"]);
      store("names").put({ "Festival!": "त्योहार" }, ["b1", "hi"]);
      store("saved").put({ bookId: "b1", text: "**त्योहार**", original: "** Festival!**" }, ["b1", "hi", "c1-p1-s1"]);
      store("words").put({ bookId: "b1", word: "Festival", sentence: "** Festival!**" }, ["b1", "hi", "en", "festival"]);
    };
    old.onsuccess = () => {
      old.result.close();
      done();
    };
  });
  expect((await db.getBook("b1"))!.book.chapters[0]).toMatchObject({ heading: "Festival!", blocks: line("Festival!") });
  const tidied = (await db.getChapter("b1", "c1", "hi"))!;
  expect(tidied.translations.map(({ text }) => text)).toEqual(["त्योहार", "नगर^(*) में"]);
  expect(tidied.cards[0]!.headline).toBe("त्योहार");
  expect((await db.listPassages())[0]).toMatchObject({ text: "त्योहार", original: "Festival!" });
  expect((await db.listWords())[0]!.sentence).toBe("Festival!");
  expect(await db.getNames("b1", "hi")).toEqual({ "Festival!": "त्योहार" });
  // The other book is as it was.
  expect((await db.getBook("b2"))!).toEqual(stored("b2", "Plain"));
  expect(await db.getChapter("b2", "c1", "hi")).toEqual(result);
});
