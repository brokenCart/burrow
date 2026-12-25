import type { LanguageCode } from "./config/languages";
import { getAudio, saveAudio, type StoredClip } from "./db";
import { ask } from "./live";

/** The longest text that can be read aloud at once, in characters. */
export const MAX_SPOKEN = 600;

/** Reads a text aloud, or finds the recording made earlier. */
export async function getClip(text: string, lang: LanguageCode, timed: boolean): Promise<StoredClip> {
  // Without storage the clip still plays; it just isn't kept.
  const saved = await getAudio(lang, text).catch(() => undefined);
  if (saved) return saved;
  const { audio, starts } = await ask<{ audio: string; starts: number[] }>("speak", { text, lang, timed });
  const bytes = Uint8Array.from(atob(audio), (letter) => letter.charCodeAt(0));
  const clip = { audio: new Blob([bytes], { type: "audio/mpeg" }), starts };
  await saveAudio([lang, text], clip).catch(() => {});
  return clip;
}
