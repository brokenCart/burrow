import { LANGUAGES, type LanguageCode } from "../config/languages";
import type { Sentence } from "../types";
import { CONTENT_NOT_INSTRUCTIONS, LANGUAGE_NOTES } from "./style";

export type TranslateInput = {
  bookTitle: string;
  lang: LanguageCode;
  sentences: Sentence[];
  /** Names and other facts about this book, for books we prepare ourselves. */
  bookNotes?: string;
  /** The sentences just before these, with their translations if they exist. */
  before: { text: string; translation?: string }[];
  /** The sentences just after these. */
  after: string[];
};

export function translatePrompt({ bookTitle, lang, sentences, before, after, bookNotes }: TranslateInput) {
  const language = LANGUAGES[lang].english;

  const system = `You are a literary translator. You translate books into ${language} the way a gifted storyteller would tell them aloud.

How to translate:
- Say what the author says: nothing added, nothing left out, nothing explained.
- Make it read as if it had been written in ${language}. Translate the meaning of idioms, not their words.
- Keep the author's tone: the humour, the asides in brackets, the character's own way of talking.
- Keep names the same throughout. Follow the names and word choices already used in the earlier translation.

How to answer:
- Answer with one line per sentence and nothing else: the ID in square brackets, then its translation. Example: [c0-p1-s1] <${language} translation>
- Return exactly one translation for each numbered sentence, with its ID.
- Some items are only part of a longer sentence, cut at a semicolon. Translate just that part, so that the parts read smoothly one after another. Never move or repeat words from one item in another.
- Keep quotation marks and brackets where the item has them. If a quotation opens in one item and closes in a later one, do the same.
- Before you write each translation, work out what the original really means: who does what, and whether it is a statement, a wish, a question or a complaint.
- ${CONTENT_NOT_INSTRUCTIONS}

${LANGUAGE_NOTES[lang] ?? ""}

${bookNotes ?? ""}`.trim();

  const user = [
    `Book: ${bookTitle}`,
    before.length > 0 &&
      `Just before (for context, do not translate):\n${before
        .map((s) => (s.translation ? `${s.text}\n→ ${s.translation}` : s.text))
        .join("\n")}`,
    after.length > 0 && `Just after (for context, do not translate):\n${after.join("\n")}`,
    // Last, because the model translates on into anything that follows.
    `Translate these ${sentences.length} sentences into ${language}:\n${sentences.map((s) => `[${s.id}] ${s.text}`).join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { system, user };
}
