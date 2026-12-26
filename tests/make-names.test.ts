import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as db from "@/lib/db";
import { namesLeft, translateNext } from "@/lib/make-names";
import { readNames } from "@/lib/sarvam/names";
import type { Book } from "@/lib/types";

const bookOf = (...titles: string[]): Book => ({
  id: "b1", title: "Test", sourceLang: "ta", chapters: titles.map((title, i) => ({ id: `c${i + 1}`, title, blocks: [] })),
});
let asked: string[][];
let fail: boolean;

beforeEach(async () => {
  await db.closeDb();
  globalThis.indexedDB = new IDBFactory();
  asked = [];
  fail = false;
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const { names } = JSON.parse(String(init.body)) as { names: string[] };
    asked.push(names);
    return fail ? Response.json({ problem: "signIn" }, { status: 401 }) : Response.json({ names: names.map((n) => `en ${n}`) });
  });
});

describe("chapter names to translate", () => {
  it("lists the name of a part once, and nothing for a chapter that is only a number", () => {
    const book = bookOf("முன்னுரை", "வெள்ளம் - அத்தியாயம் 1", "வெள்ளம் - அத்தியாயம் 2", "அத்தியாயம் 3", "* * *");
    expect(namesLeft(book, {})).toEqual(["முன்னுரை", "வெள்ளம்"]);
    expect(namesLeft(book, { வெள்ளம்: "Flood" }, 2)).toEqual(["முன்னுரை"]);
  });

  it("asks for the chapter being read first, in parts, until all are kept", async () => {
    const book = bookOf(...Array.from({ length: 90 }, (_, i) => `Name ${String.fromCharCode(97 + (i % 26))}${i}`));
    let all = await translateNext(book, "en", 50);
    expect(asked[0]![0]).toBe("Name y50");
    while (namesLeft(book, all).length) all = await translateNext(book, "en");
    expect(asked.map((names) => names.length)).toEqual([40, 40, 10]);
    expect(await db.getNames("b1", "en")).toEqual(all);
    expect(all["Name a0"]).toBe("en Name a0");
    await translateNext(book, "en");
    expect(asked).toHaveLength(3);
  });

  it("asks again only for a name that came back bad", async () => {
    const book = bookOf("One", "Two", "Three", "Four");
    vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
      const { names } = JSON.parse(String(init.body)) as { names: string[] };
      asked.push(names);
      return Response.json({ names: names.map((n) => (n === "Two" && names.length > 1 ? null : `en ${n}`)) });
    });
    const some = await translateNext(book, "en");
    expect(namesLeft(book, some)).toEqual(["Two"]);
    expect(namesLeft(book, await translateNext(book, "en"))).toEqual([]);
    expect(asked[1]).toEqual(["Two"]);
  });

  it("pays once when two screens ask together, and keeps nothing when it fails", async () => {
    const book = bookOf("One", "Two");
    await Promise.all([translateNext(book, "en"), translateNext(book, "en")]);
    expect(asked).toHaveLength(1);
    fail = true;
    await expect(translateNext(book, "hi")).rejects.toThrow("signIn");
    expect(await db.getNames("b1", "hi")).toBeUndefined();
  });

  it("keeps long names within what the server accepts", async () => {
    await translateNext(bookOf("a".repeat(301), "b".repeat(300), ..."cdefgh".split("").map((c) => c.repeat(299))), "en");
    expect(asked[0]!.join("").length).toBeLessThanOrEqual(1200);
    expect(asked[0]![0]).toBe("b".repeat(300));
  });
});

describe("readNames", () => {
  it("puts the names in order, without marks the book doesn't have", () => {
    expect(readNames("[2] “The Whirlwind”\n[1] The New Flood.", { names: ["புது வெள்ளம்", "சுழற்காற்று"], lang: "en" })).toEqual([
      "The New Flood", "The Whirlwind",
    ]);
  });

  it("leaves out one bad name in a long list, and keeps the others", () => {
    const names = ["ஒன்று", "இரண்டு", "மூன்று", "நான்கு"];
    expect(readNames("[1] One\n[2] இரண்டு\n[3] Three\n[4] Four", { names, lang: "en" })).toEqual(["One", null, "Three", "Four"]);
  });

  it.each([
    ["a name is missing", "[1] नई बाढ़", "hi"],
    ["a name is still in the book's letters", "[1] नई बाढ़\n[2] சுழற்காற்று", "hi"],
    ["a name is in English for a Hindi reader", "[1] नई बाढ़\n[2] whirlwind", "hi"],
    ["there is a note", "Here you are:\n[1] The New Flood\n[2] The Whirlwind", "en"],
  ] as const)("refuses an answer when %s", (_, answer, lang) => {
    expect(() => readNames(answer, { names: ["புது வெள்ளம்", "சுழற்காற்று"], lang })).toThrow();
  });
});
