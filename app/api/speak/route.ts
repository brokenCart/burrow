import type { SarvamAIClient } from "sarvamai";
import { z } from "zod";
import { language, logError, sarvamRoute } from "@/lib/api";
import { RUPEES } from "@/lib/config/limits";
import type { LanguageCode } from "@/lib/config/languages";
import { VOICES } from "@/lib/config/voices";
import { hearWords } from "@/lib/sarvam/listen";
import { speak } from "@/lib/sarvam/speak";
import { wordStarts } from "@/lib/spoken";
import type { Spending } from "@/lib/usage";

// Sarvam gets 45 seconds to speak. Finding the words comes after that.
export const maxDuration = 120;

/** Recordings that are timed must stay under 30 seconds. Speech runs at about 14 characters a second. */
const MAX_TIMED = 300;
const MAX_SECONDS = 30;

const input = z
  .object({
    text: z.string().trim().min(1).max(600),
    lang: language,
    /** Whether to find when each word is spoken, for highlighting. */
    timed: z.boolean(),
  });

/** Highlighting is an extra, so the reader still gets the audio when this fails. */
async function findStarts(
  client: SarvamAIClient,
  audio: Buffer,
  text: string,
  lang: LanguageCode,
  reserve: Spending["reserve"],
): Promise<number[]> {
  try {
    const settle = await reserve(MAX_SECONDS * RUPEES.perSecondHeard);
    const heard = await hearWords(client, audio, lang);
    const end = Math.max(...heard.map((word) => word.end ?? 0));
    await settle(Math.min(MAX_SECONDS, end + 1) * RUPEES.perSecondHeard);
    return wordStarts(text, heard, end);
  } catch (error) {
    logError("/api/speak timing", error);
    return [];
  }
}

export const POST = sarvamRoute(
  input,
  () => ({ kind: "clip" }),
  async (client, { text, lang, timed }, { reserve }) => {
    await reserve(text.length * RUPEES.perCharacterSpoken);
    const audio = await speak(client, text, lang, VOICES[lang]);
    const starts = timed && text.length <= MAX_TIMED ? await findStarts(client, audio, text, lang, reserve) : [];
    return Response.json({ audio: audio.toString("base64"), starts });
  },
);
