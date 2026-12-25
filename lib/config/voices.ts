import type { SarvamAI } from "sarvamai";
import type { LanguageCode } from "./languages";

/** The bulbul:v4-flash voice that reads each language. Milestone 5 adds the rest. */
export const VOICES: Partial<Record<LanguageCode, SarvamAI.TextToSpeechSpeaker>> = {
  hi: "roopa_hi_narration",
};
