import type { SarvamAI } from "sarvamai";
import type { LanguageCode } from "./languages";

/** Voices that the API lists but the SDK does not know yet. */
type NewerVoice = "meenakshi_ta_narration" | "nimisha_ml_companion" | "soumya_or_stories";

/** The bulbul:v4-flash voice that reads each language. */
export const VOICES: Record<LanguageCode, SarvamAI.TextToSpeechSpeaker | NewerVoice> = {
  hi: "roopa_hi_narration",
  bn: "roopa_bn_conversational",
  ta: "meenakshi_ta_narration",
  te: "kavitha_te_narration",
  kn: "suchitra_kn_narration",
  ml: "nimisha_ml_companion",
  mr: "mrunal_mr_narration",
  gu: "pooja_gu_conversational",
  pa: "harpreet_pa_narration",
  or: "soumya_or_stories",
  en: "aditi_en_stories",
};
