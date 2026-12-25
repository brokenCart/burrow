import { z } from "zod";
import { chapterRef, language, longText, sarvamRoute, sentence, title, uniqueIds } from "@/lib/api";
import { translateSentences } from "@/lib/sarvam/translate";
import { chatSpending } from "@/lib/usage";

export const maxDuration = 120;

const input = z.object({
  ...chapterRef,
  bookTitle: title,
  lang: language,
  sentences: z.array(sentence).min(1).max(15).refine(uniqueIds),
  before: z.array(z.object({ text: longText, translation: longText.optional() })).max(4),
  after: z.array(longText).max(2),
});

export const POST = sarvamRoute(
  input,
  ({ bookId, chapterId, lang, sentences }) => ({
    kind: "chapter",
    chapter: `${bookId} ${chapterId} ${lang}`,
    characters: sentences.reduce((sum, { text }) => sum + text.length, 0),
  }),
  async (client, request) =>
    Response.json({ translations: await translateSentences(client, request, chatSpending) }),
);
