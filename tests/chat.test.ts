import { type SarvamAIClient, SarvamAIError } from "sarvamai";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { translatePrompt } from "@/lib/prompts/translate";
import { askJson } from "@/lib/sarvam/chat";
import { isSpoiled, translateSentences } from "@/lib/sarvam/translate";

const input = {
  bookTitle: "Test",
  lang: "hi" as const,
  sentences: [
    { id: "s1", text: "Down, down, down." },
    { id: "s2", text: "She fell." },
  ],
  before: [],
  after: [],
};

/** A stand-in for Sarvam that gives these answers in turn. No request is made. */
function fakeClient(...answers: (string | Error)[]) {
  const completionsV2 = vi.fn(async () => {
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return { choices: [{ finish_reason: "stop", message: { content: answer } }] };
  });
  return { client: { chat: { completionsV2 } } as unknown as SarvamAIClient, completionsV2 };
}

const good = "[s1] नीचे, नीचे, नीचे।\n[s2] वह गिर गई।";

describe("isSpoiled", () => {
  it("allows web addresses and names that are in the source", () => {
    const source = "Alice read the eBook online at www.gutenberg.org/ebooks/55.";
    expect(isSpoiled("Alice ने eBook को www.gutenberg.org/ebooks/55 पर पढ़ा।", source, "hi")).toBe(false);
  });

  it("catches stray English, and addresses that are not in the source", () => {
    expect(isSpoiled("ऐलिस ने online पढ़ा।", "Alice read it online.", "hi")).toBe(true);
    expect(isSpoiled("ऐलिस ने www.example.com पढ़ा।", "Alice read it.", "hi")).toBe(true);
  });
});

describe("translateSentences", () => {
  it("skips what the model writes before the first sentence, such as the book's title", async () => {
    const { client, completionsV2 } = fakeClient(`किताब: परीक्षा\n${good}`);
    expect((await translateSentences(client, input)).map((t) => t.text)).toEqual(["नीचे, नीचे, नीचे।", "वह गिर गई।"]);
    expect(completionsV2).toHaveBeenCalledTimes(1);
  });

  it("refuses a line without an ID further on, which can be the rest of a sentence", async () => {
    const answer = "[s1] नीचे, नीचे,\nनीचे।\n[s2] वह गिर गई।";
    await expect(translateSentences(fakeClient(answer, answer).client, input)).rejects.toThrow("no sentence ID");
  });

  it("doesn't take a book for an English one", () => {
    const { system, user } = translatePrompt({ ...input, lang: "ta", sentences: [{ id: "s1", text: "वह गिर गई।" }] });
    expect(system + user).not.toContain("English");
  });

  it("returns one translation for each sentence", async () => {
    const { client } = fakeClient(good);
    expect((await translateSentences(client, input)).map((t) => t.sentenceId)).toEqual(["s1", "s2"]);
  });

  it.each([
    ["misses a sentence", "[s1] नीचे।"],
    ["invents a sentence", `${good}\n[s9] और।`],
    ["repeats a sentence", `${good}\n[s2] वह गिरी।`],
    ["leaves in English words", "[s1] नीचे।\n[s2] वह falling थी।"],
  ])("tries again once if the answer %s", async (_, bad) => {
    const { client, completionsV2 } = fakeClient(bad, good);
    expect(await translateSentences(client, input)).toHaveLength(2);
    expect(completionsV2).toHaveBeenCalledTimes(2);
  });

  it("gives a clear error after two bad answers", async () => {
    const { client, completionsV2 } = fakeClient("[s1] नीचे।", "[s1] नीचे।", good);
    await expect(translateSentences(client, input)).rejects.toThrow("unusable answer twice");
    expect(completionsV2).toHaveBeenCalledTimes(2);
  });

  it("does not try again when the credits have run out", async () => {
    const { client, completionsV2 } = fakeClient(new SarvamAIError({ statusCode: 402 }), good);
    await expect(translateSentences(client, input)).rejects.toThrow("credits have run out");
    expect(completionsV2).toHaveBeenCalledTimes(1);
  });
});

describe("askJson", () => {
  it("asks the model that never reasons, since reasoning can use up the whole answer", async () => {
    const { client, completionsV2 } = fakeClient('{"headline":"नीचे"}');
    const request = { client, prompt: { system: "", user: "" }, temperature: 0, maxTokens: 600 };
    expect(await askJson(request, "card", z.object({ headline: z.string() }), (card) => card.headline)).toBe("नीचे");
    expect(completionsV2).toHaveBeenCalledWith(
      expect.objectContaining({ model: "sarvam-105b-conversations", response_format: expect.objectContaining({ type: "json_schema" }) }),
    );
  });
});
