import type { SarvamAIClient } from "sarvamai";
import { expect, it, vi } from "vitest";
import { makeCards, quoteScene } from "@/lib/sarvam/cards";
import { translateNames } from "@/lib/sarvam/names";
import type { Spending } from "@/lib/usage";

const reserve = vi.fn(async () => async () => {});
const spending: Spending = { reserve, chat: { beforeCall: () => () => {} } };
const chatAnswer = (content: string) => ({ choices: [{ finish_reason: "stop", message: { content } }] });

/** Stands in for Sarvam. Prism's scores are used up in turn, one for each question. */
function fakeClient({ scores, chat, translate }: { scores: number[]; chat: string[]; translate?: (input: string) => string }) {
  const completionsV2 = vi.fn(async () => chatAnswer(chat.shift()!));
  const create = vi.fn(async ({ questions }: { state: unknown; questions: object }) => ({
    answers: Object.fromEntries(Object.keys(questions).map((id) => [id, { type: "noul", noul: scores.shift() }])),
  }));
  const text = { translate: async ({ input }: { input: string }) => ({ translated_text: translate!(input) }) };
  return { client: { chat: { completionsV2 }, decisions: { create }, text } as unknown as SarvamAIClient, completionsV2, create };
}

const card = (headline: string) => JSON.stringify({ line: "none", headline, body1: "एक।", body2: "दो।" });
const scene = {
  bookTitle: "Test", chapterTitle: "One", chapterId: "c1", lang: "hi" as const,
  sentences: [{ id: "c1-p1-s1", text: "She fell." }, { id: "c1-p1-s2", text: "It was dark." }],
  translations: [{ sentenceId: "c1-p1-s1", lang: "hi", text: "वह गिर गई।" }, { sentenceId: "c1-p1-s2", lang: "hi", text: "अँधेरा था।" }],
};

it("compares each card with the author's own words before anyone sees it", async () => {
  const { client, completionsV2, create } = fakeClient({ scores: [0.9], chat: [card("गिरना")] });
  expect((await makeCards(client, scene, spending)).cards[0]!.headline).toBe("गिरना");
  expect(completionsV2).toHaveBeenCalledTimes(1);
  expect(create.mock.calls[0]![0].state).toEqual({ passage: "She fell. It was dark.", card: { headline: "गिरना", body: "एक। दो।" } });
});

it("writes a card again if it doesn't match, and then quotes the passage", async () => {
  const again = fakeClient({ scores: [0.2, 0.9], chat: [card("उड़ना"), card("गिरना")] });
  expect((await makeCards(again.client, scene, spending)).cards[0]!.headline).toBe("गिरना");

  const never = fakeClient({ scores: [0.2, 0.3], chat: [card("उड़ना"), card("तैरना")] });
  expect((await makeCards(never.client, scene, spending)).cards[0]).toEqual({
    id: "c1-p1-s1-card", chapterId: "c1", sentenceIds: ["c1-p1-s1", "c1-p1-s2"], headline: "वह गिर गई", body: "अँधेरा था।",
  });
});

it("doesn't show a card that couldn't be checked", async () => {
  const { client } = fakeClient({ scores: [], chat: [card("गिरना")] });
  await expect(makeCards(client, scene, spending)).rejects.toThrow();
});

it("quotes a spoken line if there is one, and shortens what is long", () => {
  expect(quoteScene(["“Down we go again,” she said.", "It was dark."], ["Down we go again"]).headline).toBe("“Down we go again”");
  const { headline, body } = quoteScene([Array(30).fill("one").join(" "), Array(60).fill("two").join(" ")], []);
  expect(headline).toBe(`${Array(8).fill("one").join(" ")}…`);
  expect(body.split(" ")).toHaveLength(40);
});

const book = { bookTitle: "गोदान", sourceLang: "hi" as const, lang: "en" as const };

it("translates names a few at a time", async () => {
  const asked: string[] = [];
  const names = ["एक", "दो", "तीन", "चार", "पाँच", "छह"];
  const { client } = fakeClient({ scores: Array(6).fill(0.9), chat: [], translate: (input) => (asked.push(input), input.replace(/[^\n]+/g, "Name")) });
  expect(await translateNames(client, { ...book, names }, spending)).toEqual(Array(6).fill("Name"));
  expect(asked).toEqual(["एक\n\nदो\n\nतीन\n\nचार\n\nपाँच", "छह"]);
});

it("asks the language model for a name that became something else", async () => {
  const { client } = fakeClient({ scores: [0.1, 0.9], chat: ["[1] Godaan"], translate: () => "New\n\nPremchand" });
  expect(await translateNames(client, { ...book, names: ["गोदान", "प्रेमचंद"] }, spending)).toEqual(["Godaan", "Premchand"]);
});

it("doesn't guess which name is which when a remark was added", async () => {
  const { client, create } = fakeClient({ scores: [], chat: ["[1] Godaan\n[2] Premchand"], translate: () => "Here you are:\n\nNew\n\nPremchand" });
  expect(await translateNames(client, { ...book, names: ["गोदान", "प्रेमचंद"] }, spending)).toEqual(["Godaan", "Premchand"]);
  expect(create).not.toHaveBeenCalled();
});
