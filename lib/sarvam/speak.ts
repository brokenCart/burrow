import type { SarvamAI, SarvamAIClient } from "sarvamai";
import { LANGUAGES, type LanguageCode } from "../config/languages";
import type { VOICES } from "../config/voices";
import { SarvamError, toSarvamError } from "./chat";

/** Reads a text aloud and returns an MP3. */
export async function speak(
  client: SarvamAIClient,
  text: string,
  lang: LanguageCode,
  speaker: (typeof VOICES)[LanguageCode],
): Promise<Buffer> {
  let audio: string | undefined;
  try {
    const response = await client.textToSpeech.convert({
      text,
      language_code: LANGUAGES[lang].speech,
      model: "bulbul:v4-flash",
      speaker: speaker as SarvamAI.TextToSpeechSpeaker,
      speech_sample_rate: 24000,
      output_audio_codec: "mp3",
    });
    audio = response.audios[0];
  } catch (error) {
    throw toSarvamError(error);
  }
  if (!audio) throw new SarvamError("Sarvam sent no audio.");
  return Buffer.from(audio, "base64");
}
