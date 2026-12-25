/** The languages that both sarvam-105b and bulbul:v4-flash support. */
export const LANGUAGES = {
  hi: { speech: "hi-IN", name: "हिन्दी", english: "Hindi", script: "Devanagari" },
  bn: { speech: "bn-IN", name: "বাংলা", english: "Bengali", script: "Bengali" },
  ta: { speech: "ta-IN", name: "தமிழ்", english: "Tamil", script: "Tamil" },
  te: { speech: "te-IN", name: "తెలుగు", english: "Telugu", script: "Telugu" },
  kn: { speech: "kn-IN", name: "ಕನ್ನಡ", english: "Kannada", script: "Kannada" },
  ml: { speech: "ml-IN", name: "മലയാളം", english: "Malayalam", script: "Malayalam" },
  mr: { speech: "mr-IN", name: "मराठी", english: "Marathi", script: "Devanagari" },
  gu: { speech: "gu-IN", name: "ગુજરાતી", english: "Gujarati", script: "Gujarati" },
  pa: { speech: "pa-IN", name: "ਪੰਜਾਬੀ", english: "Punjabi", script: "Gurmukhi" },
  or: { speech: "od-IN", name: "ଓଡ଼ିଆ", english: "Odia", script: "Odia" },
  en: { speech: "en-IN", name: "English", english: "English", script: "Latin" },
} as const;

export type LanguageCode = keyof typeof LANGUAGES;
