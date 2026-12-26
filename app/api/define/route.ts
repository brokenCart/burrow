import { z } from "zod";
import { language, longText, sarvamRoute, title } from "@/lib/api";
import { defineWords } from "@/lib/sarvam/define";
import { chatSpending } from "@/lib/usage";

// Sarvam gets 45 seconds, and a second try.
export const maxDuration = 120;

const input = z
  .object({
    bookTitle: title,
    sourceLang: language,
    lang: language,
    wordLang: language,
    word: z.string().min(1).max(60),
    original: longText,
    translation: longText,
  })
  .refine(({ wordLang, lang, sourceLang }) => wordLang === lang || wordLang === sourceLang)
  .refine(({ word, wordLang, lang, original, translation }) =>
    (wordLang === lang ? translation : original).includes(word),
  );

export const POST = sarvamRoute(
  input,
  () => ({ kind: "meaning" }),
  async (client, { word, original, translation, ...book }) => {
    const sentences = [{ original, translation, words: [word] }];
    const [meaning] = await defineWords(client, { ...book, sentences }, chatSpending);
    return Response.json({ meaning });
  },
);
