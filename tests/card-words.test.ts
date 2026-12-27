import { expect, it } from "vitest";
import { cardTextId, wordOnCard } from "@/lib/card-words";
import type { Card } from "@/lib/types";

const card = (id: string): Card => ({ id, chapterId: "c1", sentenceIds: [], headline: "“मुझे देर हो जाएगी!”", body: "ऐलिस बहन के पास बैठी थी। फिर ख़रगोश तेज़ी से भागा।" });
const cards = [card("c1-p1-s1-card"), card("c1-p5-s1-card")];

it("finds the card and the sentence that a word is in", () => {
  const at = (part: "headline" | "body", start: number) => wordOnCard(cards, { sentenceId: cardTextId("c1-p5-s1-card", part), start }, "hi");
  expect(at("headline", 1)).toEqual({ card: cards[1], sentence: cards[1]!.headline });
  expect(at("body", 0)?.sentence).toBe("ऐलिस बहन के पास बैठी थी।");
  expect(at("body", cards[1]!.body.indexOf("भागा"))?.sentence).toBe("फिर ख़रगोश तेज़ी से भागा।");
});

it("finds nothing once the card is gone", () => {
  expect(wordOnCard([], { sentenceId: "c1-p5-s1-card body", start: 0 }, "hi")).toBeUndefined();
});
