import { describe, expect, it } from "vitest";
import { cardsBefore, placeIn } from "@/lib/left-off";
import type { Card } from "@/lib/types";

const card = (n: number): Card => ({
  id: `c1-p${n}-s1-card`,
  chapterId: "c1",
  sentenceIds: [`c1-p${n}-s1`, `c1-p${n}-s2`],
  headline: `${n}`,
  body: `${n}`,
});
const cards = [1, 2, 3, 4, 5].map(card);

describe("the place a reader left", () => {
  it.each([
    ["/book/abc/c2", { chapterId: "c2", sentenceId: undefined }],
    ["/book/abc/c2#c2-p4-s1-card", { chapterId: "c2", sentenceId: "c2-p4-s1" }],
    ["/book/abc/c2/read#c2-p4-s3", { chapterId: "c2", sentenceId: "c2-p4-s3" }],
    ["/book/abc/c2/read", { chapterId: "c2", sentenceId: undefined }],
    ["/book/abc/c2/c2-p4-s1-card?in=ta", { chapterId: "c2", sentenceId: "c2-p4-s1" }],
    ["/alice/c1#c1-p4-s1-card", { chapterId: "c1", sentenceId: "c1-p4-s1" }],
    ["/alice/c1/read?in=en#c1-p4-s1", { chapterId: "c1", sentenceId: "c1-p4-s1" }],
    ["/book/abc", undefined],
  ])("is found in %s", (place, found) => expect(placeIn(place)).toEqual(found));
});

describe("what came before it", () => {
  const before = (sentenceId?: string) => cardsBefore(cards, sentenceId).map(({ headline }) => headline);

  it("is the last three cards, in the order of the story", () => expect(before("c1-p5-s1")).toEqual(["2", "3", "4"]));
  it("works from any sentence of a card", () => expect(before("c1-p5-s2")).toEqual(["2", "3", "4"]));
  it("is fewer near the start", () => expect(before("c1-p2-s1")).toEqual(["1"]));
  it("never tells what comes next", () => {
    expect(before("c1-p1-s1")).toEqual([]);
    // A sentence whose card isn't made yet.
    expect(before("c1-p9-s1")).toEqual([]);
    expect(before(undefined)).toEqual([]);
  });
});
