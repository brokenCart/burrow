import { z } from "zod";
import { language, sarvamRoute, title } from "@/lib/api";
import { translateNames } from "@/lib/sarvam/names";
import { chatSpending } from "@/lib/usage";

// Sarvam gets 45 seconds, and a second try.
export const maxDuration = 120;

const input = z
  .object({
    bookTitle: title,
    sourceLang: language,
    lang: language,
    // One line each, because the answer is read line by line.
    names: z.array(title.regex(/^.*\p{L}.*$/u)).min(1).max(40),
  })
  .refine(({ sourceLang, lang }) => sourceLang !== lang);

/** Translates the chapter names of a book. */
export const POST = sarvamRoute(
  input,
  ({ names }) => ({ kind: "names", count: names.length }),
  async (client, request) => Response.json({ names: await translateNames(client, request, chatSpending) }),
);
