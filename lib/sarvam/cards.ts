import type { SarvamAIClient } from "sarvamai";
import { z } from "zod";
import { cutScenes, spokenLines } from "../cards";
import { cardsPrompt, type CardsInput } from "../prompts/cards";
import { tidyQuotes } from "../punctuation";
import type { Card, Sentence, Translation } from "../types";
import type { Spending } from "../usage";
import { askJson, BadAnswerError } from "./chat";
import { matchesPassage } from "./prism";

type Input = Omit<CardsInput, "scene" | "lines"> & {
  chapterId: string;
  sentences: Sentence[];
  /** Translations of the sentences, in the same order. */
  translations: Translation[];
};

/**
 * Makes one card for each scene in a batch of about 40 sentences: 4 for a full
 * batch, fewer for a short one. They come back in story order, without images.
 *
 * Each scene is a separate request, so a card cannot borrow from another scene. If one
 * fails, the others are paid for already, so they still come back, with the error.
 *
 * Prism compares every card with its passage. One that doesn't match is written again, and
 * if that doesn't match either, the card quotes the passage instead.
 */
export async function makeCards(
  client: SarvamAIClient,
  { sentences, translations, chapterId, ...input }: Input,
  { chat: hooks, reserve }: Spending,
): Promise<{ cards: Card[]; error?: unknown }> {
  // Many English books put speech in ‘ ’. As “ ”, its lines can be found and quoted.
  const textOf = new Map(
    translations.map((t) => [t.sentenceId, input.lang === "en" ? tidyQuotes(t.text, "en") : t.text]),
  );

  const makeCard = async (sceneSentences: Sentence[]): Promise<Card> => {
    const scene = sceneSentences.map(({ id, text }) => ({ text, translation: textOf.get(id) ?? "" }));
    const lines = spokenLines(scene.map((s) => s.translation).join(" "));

    const request = {
      client,
      prompt: cardsPrompt({ ...input, scene, lines }),
      temperature: 0.3,
      maxTokens: 600,
      hooks,
    };
    const place = { id: `${sceneSentences[0]!.id}-card`, chapterId, sentenceIds: sceneSentences.map((s) => s.id) };
    const write = () => askJson(
      request,
      "card",
      z.object({
        // Only real lines from the translation can be chosen, so no quotation is made up.
        line: z.enum([...lines, "none"]),
        headline: z.string(),
        body1: z.string(),
        body2: z.string(),
      }),
      (card) => {
        const [title, body1, body2] = [card.headline, card.body1, card.body2].map((text) =>
          (input.lang === "en" ? text : tidyQuotes(text, input.lang)).replace(/।+/g, "।").trim(),
        ) as [string, string, string];
        const headline = card.line === "none" ? title.replace(/[“”।]/g, "") : `“${card.line}”`;
        if (!headline || !body1 || !body2) {
          throw new BadAnswerError("A card has no headline or no body.");
        }
        return { ...place, headline, body: `${body1} ${body2}` };
      },
    );
    const passage = scene.map((s) => s.text).join(" ");
    for (let tries = 0; tries < 2; tries++) {
      const card = await write();
      if (await matchesPassage(client, passage, card, reserve)) return card;
    }
    return { ...place, ...quoteScene(scene.map((s) => s.translation), lines) };
  };

  const results = await Promise.allSettled(cutScenes(sentences).map(makeCard));
  const cards = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
  const failed = results.find((result) => result.status === "rejected");
  if (!failed) return { cards };
  if (cards.length === 0) throw failed.reason;
  return { cards, error: failed.reason };
}

const shorten = (text: string, words: number) => {
  const all = text.trim().split(/\s+/);
  return all.length <= words ? text.trim() : `${all.slice(0, words).join(" ").replace(/[,;:—–-]+$/, "")}…`;
};

/** A card with nothing but the passage's own words: a line that is spoken in it, and how it begins. */
export function quoteScene(translations: string[], lines: string[]): Pick<Card, "headline" | "body"> {
  const [first = "", ...rest] = translations;
  const headline = lines[0] ? `“${lines[0]}”` : shorten(first.replace(/[“”।]/g, ""), 8);
  // Without a spoken line the headline is the first sentence, so the text goes on from there.
  const body = lines[0] || !rest.length ? translations.slice(0, 2) : rest.slice(0, 2);
  return { headline, body: shorten(body.join(" "), 40) };
}
