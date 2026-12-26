import type { SarvamAIClient } from "sarvamai";
import { LANGUAGES, type LanguageCode } from "../config/languages";
import type { HeardWord } from "../spoken";
import { SarvamError, toSarvamError } from "./chat";

/** The reader is waiting for a recording that is already made, so this can't take long. */
const PATIENCE = { timeoutInSeconds: 12 };

/** Finds when each word of a recording is spoken. The recording can be up to 30 seconds long. */
export async function hearWords(client: SarvamAIClient, audio: Buffer, lang: LanguageCode): Promise<HeardWord[]> {
  let words: HeardWord[] | undefined;
  try {
    const response = await client.speechToText.transcribe({
      file: { data: audio, filename: "card.mp3", contentType: "audio/mpeg" },
      model: "saaras:v4",
      mode: "verbatim",
      language_code: LANGUAGES[lang].speech,
      timestamp_granularity: "word",
    }, PATIENCE);
    words = response.words;
  } catch (error) {
    throw toSarvamError(error);
  }
  if (!words?.length) throw new SarvamError("Sarvam sent no word times.");
  return words;
}
