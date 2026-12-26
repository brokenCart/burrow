import { z } from "zod";
import { chapterRef, explain, language, logError, longText, sarvamRoute, sentence, title, uniqueIds } from "@/lib/api";
import { makeCards } from "@/lib/sarvam/cards";
import { chatSpending } from "@/lib/usage";

export const maxDuration = 120;

const input = z
  .object({
    ...chapterRef,
    bookTitle: title,
    chapterTitle: title,
    lang: language,
    sentences: z.array(sentence).min(1).max(40).refine(uniqueIds),
    translations: z.array(z.object({ sentenceId: z.string().max(40), text: longText })).max(40),
  })
  .refine(({ sentences, translations }) => {
    const translated = new Set(translations.map((item) => item.sentenceId));
    return translated.size === sentences.length && sentences.every(({ id }) => translated.has(id));
  });

export const POST = sarvamRoute(
  input,
  ({ bookId, chapterId, lang, sentences }) => ({
    kind: "chapter",
    chapter: `${bookId} ${chapterId} ${lang}`,
    characters: sentences.reduce((sum, { text }) => sum + text.length, 0),
  }),
  async (client, { translations, ...request }) => {
    const { cards, error } = await makeCards(
      client,
      { ...request, translations: translations.map((item) => ({ ...item, lang: request.lang })) },
      chatSpending,
    );
    if (!error) return Response.json({ cards });
    logError("/api/cards, some of them", error);
    return Response.json({ cards, why: explain(error).why });
  },
);
