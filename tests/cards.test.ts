import { describe, expect, it } from "vitest";
import { cutScenes, pickImages, spokenLines } from "@/lib/cards";
import type { Card, Chapter, Sentence } from "@/lib/types";

const paragraph = (p: number, count: number): Sentence[] =>
  Array.from({ length: count }, (_, i) => ({ id: `c1-p${p}-s${i + 1}`, text: "Text." }));

describe("cutScenes", () => {
  it("cuts a full batch into four, at paragraph breaks", () => {
    const sentences = [6, 5, 9, 4, 8, 8].flatMap((count, i) => paragraph(i + 1, count));
    const scenes = cutScenes(sentences);
    expect(scenes).toHaveLength(4);
    expect(scenes.flat()).toEqual(sentences);
    expect(scenes.every((scene) => scene[0]!.id.endsWith("-s1"))).toBe(true);
  });

  it("still cuts one very long paragraph", () => {
    expect(cutScenes(paragraph(1, 40)).map((s) => s.length)).toEqual([10, 10, 10, 10]);
  });

  it("makes one scene from a few sentences", () => {
    expect(cutScenes(paragraph(1, 3))).toHaveLength(1);
  });
});

describe("pickImages", () => {
  const card = (id: string, ...sentenceIds: string[]): Card => ({ id, chapterId: "c1", sentenceIds, headline: "", body: "" });
  const img = (id: string) => ({ type: "img" as const, id, src: `${id}.jpg` });
  const p = (n: number) => ({ type: "p" as const, id: `c1-p${n}`, sentences: paragraph(n, 1) });
  const chapter = (...blocks: Chapter["blocks"]): Chapter => ({ id: "c1", title: "", blocks });
  const images = (cards: Card[]) => cards.map((c) => c.imageId);

  it("prefers the card whose text comes just before the image", () => {
    const cards = [card("a", "c1-p1-s1"), card("b", "c1-p2-s1")];
    expect(images(pickImages(chapter(p(1), img("i1"), p(2)), cards))).toEqual(["i1", undefined]);
  });

  it("gives a second image to the next card instead of replacing the first", () => {
    const cards = [card("a", "c1-p1-s1"), card("b", "c1-p2-s1")];
    expect(images(pickImages(chapter(p(1), img("i1"), img("i2"), p(2)), cards))).toEqual(["i1", "i2"]);
  });

  it("uses an image at the very start of a chapter", () => {
    expect(images(pickImages(chapter(img("i1"), p(1)), [card("a", "c1-p1-s1")]))).toEqual(["i1"]);
  });
});

describe("spokenLines", () => {
  it("finds lines of speech, and skips labels", () => {
    expect(spokenLines("लेबल पर “मुझे पी लो” लिखा था। उसने कहा, “हाय! हाय! मुझे देर हो जाएगी!”")).toContain(
      "हाय! हाय! मुझे देर हो जाएगी!",
    );
    expect(spokenLines("लेबल पर “मुझे पी लो” लिखा था।")).toEqual([]);
  });
});
