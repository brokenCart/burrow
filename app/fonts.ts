import {
  Anek_Bangla,
  Anek_Devanagari,
  Anek_Gujarati,
  Anek_Gurmukhi,
  Anek_Kannada,
  Anek_Odia,
  Anek_Tamil,
  Anek_Telugu,
  Eczar,
  Noto_Sans_Malayalam,
  Noto_Serif_Bengali,
  Noto_Serif_Gujarati,
  Noto_Serif_Gurmukhi,
  Noto_Serif_Kannada,
  Noto_Serif_Malayalam,
  Noto_Serif_Oriya,
  Noto_Serif_Tamil,
  Noto_Serif_Telugu,
  Tiro_Devanagari_Hindi,
} from "next/font/google";

// Used by the Hindi demo, so these load straight away.
const eczar = Eczar({ subsets: ["devanagari", "latin"], variable: "--eczar" });
const anekDevanagari = Anek_Devanagari({ subsets: ["devanagari", "latin"], variable: "--anek-devanagari" });
const tiro = Tiro_Devanagari_Hindi({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--tiro",
});

// The browser fetches these only when text in that script is on the page.
const anekBangla = Anek_Bangla({ preload: false, variable: "--anek-bangla" });
const anekGujarati = Anek_Gujarati({ preload: false, variable: "--anek-gujarati" });
const anekGurmukhi = Anek_Gurmukhi({ preload: false, variable: "--anek-gurmukhi" });
const anekKannada = Anek_Kannada({ preload: false, variable: "--anek-kannada" });
// Anek draws Malayalam much smaller than the other scripts, so this one is Noto.
const sansMalayalam = Noto_Sans_Malayalam({ preload: false, variable: "--sans-malayalam" });
const anekOdia = Anek_Odia({ preload: false, variable: "--anek-odia" });
const anekTamil = Anek_Tamil({ preload: false, variable: "--anek-tamil" });
const anekTelugu = Anek_Telugu({ preload: false, variable: "--anek-telugu" });
const serifBengali = Noto_Serif_Bengali({ preload: false, variable: "--serif-bengali" });
const serifGujarati = Noto_Serif_Gujarati({ preload: false, variable: "--serif-gujarati" });
const serifGurmukhi = Noto_Serif_Gurmukhi({ preload: false, variable: "--serif-gurmukhi" });
const serifKannada = Noto_Serif_Kannada({ preload: false, variable: "--serif-kannada" });
const serifMalayalam = Noto_Serif_Malayalam({ preload: false, variable: "--serif-malayalam" });
const serifOdia = Noto_Serif_Oriya({ preload: false, variable: "--serif-odia" });
const serifTamil = Noto_Serif_Tamil({ preload: false, variable: "--serif-tamil" });
const serifTelugu = Noto_Serif_Telugu({ preload: false, variable: "--serif-telugu" });

/** Defines every font variable. globals.css picks between them by language. */
export const fontVariables = [
  eczar,
  anekDevanagari,
  tiro,
  anekBangla,
  anekGujarati,
  anekGurmukhi,
  anekKannada,
  sansMalayalam,
  anekOdia,
  anekTamil,
  anekTelugu,
  serifBengali,
  serifGujarati,
  serifGurmukhi,
  serifKannada,
  serifMalayalam,
  serifOdia,
  serifTamil,
  serifTelugu,
]
  .map((font) => font.variable)
  .join(" ");
