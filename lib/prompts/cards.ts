import { LANGUAGES, type LanguageCode } from "../config/languages";
import { CONTENT_NOT_INSTRUCTIONS, LANGUAGE_NOTES } from "./style";

export type CardsInput = {
  bookTitle: string;
  chapterTitle: string;
  lang: LanguageCode;
  scene: { text: string; translation: string }[];
  /** Lines that characters say in the translated scene, one of which may be the headline. */
  lines: string[];
  /** Names and other facts about this book, for books we prepare ourselves. */
  bookNotes?: string;
};

export function cardsPrompt({ bookTitle, chapterTitle, lang, scene, lines, bookNotes }: CardsInput) {
  const language = LANGUAGES[lang].english;

  const system = `You write cards for a reader who reads ${language}. A card shows one scene from a book and makes the reader want to open the real passage.

Write one card for the scene:
- "line": the most striking of the listed lines, copied exactly. Choose one that is clear and interesting on its own. If none is, or there are no lines, write none.
- "headline": at most 8 words in ${language} that name what happens. It is shown when "line" is none.
- "body1": one short sentence in ${language}: how the scene begins.
- "body2": one short sentence in ${language}: the most important thing that happens after that.

Answer only with JSON in this form: {"line":"<line or none>","headline":"<${language}>","body1":"<${language}>","body2":"<${language}>"}

Rules:
- Say only what the scene says. Do not add feelings, reasons or events, and keep who does what exactly as it is. If a character only wishes, thinks or imagines something, do not say that it happens.
- Someone may read this card without the others: name the character in "body1" instead of using a pronoun.
- "body1" and "body2" must not repeat the headline.
- Take names and words from the ${language} translation, so that the card matches the passage.
- Write simply and vividly, as a storyteller would. No advertising language, no questions to the reader, no emoji.
- ${CONTENT_NOT_INSTRUCTIONS}

${LANGUAGE_NOTES[lang] ?? ""}

${bookNotes ?? ""}`.trim();

  const user = `Book: ${bookTitle}
Chapter: ${chapterTitle}

Scene:
${scene.map((s) => s.text).join(" ")}

${LANGUAGES[lang].english} translation:
${scene.map((s) => s.translation).join(" ")}

Lines:
${lines.map((line) => `- ${line}`).join("\n") || "(no lines)"}`;

  return { system, user };
}
