import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { parseEpub } from "@/lib/epub/parse";
import type { Card, Chapter, Translation } from "@/lib/types";

const read = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(`public/books/alice/${name}`, "utf8")) as T;

describe("the saved Alice chapter", async () => {
  const chapter = await read<Chapter>("c1.json");
  const { translations, cards } = await read<{ translations: Translation[]; cards: Card[] }>("c1.hi.json");
  const ids = chapter.blocks.flatMap((b) => (b.type === "p" ? b.sentences.map((s) => s.id) : []));

  it("is what the parser produces today", async () => {
    const dom = new (new JSDOM().window.DOMParser)();
    const { book } = await parseEpub(await readFile("books/alice.epub"), "alice", dom);
    expect(chapter).toEqual(book.chapters[0]);
  });

  it("has one translation for each sentence, in order", () => {
    expect(translations.map((t) => t.sentenceId)).toEqual(ids);
    expect(translations.every((t) => t.text.trim() !== "")).toBe(true);
  });

  it("has cards that cover the chapter, in order", () => {
    expect(cards.flatMap((c) => c.sentenceIds)).toEqual(ids);
  });

  it("quotes only lines that are in the card's own passage", () => {
    const textOf = new Map(translations.map((t) => [t.sentenceId, t.text]));
    for (const card of cards.filter((c) => c.headline.startsWith("“"))) {
      const passage = card.sentenceIds.map((id) => textOf.get(id)).join(" ");
      expect(passage).toContain(card.headline.slice(1, -1));
    }
  });
});
