import type { SarvamAIClient } from "sarvamai";
import { RUPEES } from "../config/limits";
import type { Reserve } from "../usage";
import { SarvamError, toSarvamError } from "./chat";

/** What the answer is yes and no to. Text from a book belongs in the state, never here. */
type Question = { instructions: string; yes: string; no: string };

/** Asks sarvam-prism yes-or-no questions about some data. Returns how likely each yes is, from 0 to 1. */
async function askPrism(
  client: SarvamAIClient,
  state: Record<string, unknown>,
  questions: Record<string, Question>,
  reserve: Reserve,
): Promise<Record<string, number>> {
  const request = {
    model: "sarvam-prism" as const,
    state,
    questions: Object.fromEntries(
      Object.entries(questions).map(([id, { instructions, yes, no }]) => [
        id,
        { type: "noul" as const, instructions, criteria: { true: yes, false: no } },
      ]),
    ),
  };
  // No tokenizer here, so assume one token per character, which is far too many.
  const worst = JSON.stringify(request).length * RUPEES.perPrismToken;
  const settle = await reserve(worst);
  let spent = worst;
  try {
    const { answers, usage } = await client.decisions.create(request);
    if (usage) spent = usage.input_tokens * RUPEES.perPrismToken;
    return Object.fromEntries(
      Object.keys(questions).map((id) => {
        const answer = answers[id];
        if (answer?.type !== "noul") throw new SarvamError("Prism left out an answer.");
        return [id, answer.noul];
      }),
    );
  } catch (error) {
    throw toSarvamError(error);
  } finally {
    await settle(spent);
  }
}

/**
 * On 27 December 2026 the 88 cards of Alice scored 0.84 or more, but for two: 0.59, and 0.29 for one
 * that did add something. The same cards with a wrong passage or a wrong sentence got 0.42 at most.
 */
const LEAST = 0.5;

/** Whether a card says only what its passage says. The two can be in different languages. */
export async function matchesPassage(
  client: SarvamAIClient,
  passage: string,
  { headline, body }: { headline: string; body: string },
  reserve: Reserve,
): Promise<boolean> {
  const { faithful } = await askPrism(
    client,
    { passage, card: { headline, body } },
    {
      faithful: {
        instructions: "Does the passage support everything the card says? The card may be in another language than the passage.",
        yes: "Every event, person and fact on the card is in the passage, even if worded differently or shortened.",
        no: "The card says something the passage does not say, or gets wrong who does what.",
      },
    },
    reserve,
  );
  return faithful! >= LEAST;
}

/** Whether each name of a book or chapter was translated into the same name, and not into something else. */
export async function areSameNames(
  client: SarvamAIClient,
  pairs: { original: string; translation: string }[],
  reserve: Reserve,
): Promise<boolean[]> {
  const answers = await askPrism(
    client,
    { names: Object.fromEntries(pairs.map((pair, i) => [`n${i + 1}`, pair])) },
    Object.fromEntries(
      pairs.map((_, i) => [
        `n${i + 1}`,
        {
          instructions: `Look only at n${i + 1}. Is its translation a fair rendering of its original, the title of a book or chapter or the name of an author?`,
          yes: "It has the same meaning, or it is the same name or words spelled out in the other script.",
          no: "It means something else, leaves out most of the name, or is a remark about the translation.",
        },
      ]),
    ),
    reserve,
  );
  return pairs.map((_, i) => answers[`n${i + 1}`]! >= LEAST);
}
