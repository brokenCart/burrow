import { LANGUAGES, type LanguageCode } from "../config/languages";
import { CONTENT_NOT_INSTRUCTIONS } from "./style";

export type NamesInput = {
  bookTitle: string;
  /** The language of the book. */
  sourceLang: LanguageCode;
  lang: LanguageCode;
  /** Chapter names, without "Chapter 4" and the like. */
  names: string[];
};

export function namesPrompt({ bookTitle, sourceLang, lang, names }: NamesInput) {
  const [from, to] = [LANGUAGES[sourceLang].english, LANGUAGES[lang].english];

  const system = `You translate the chapter names of a book from ${from} into ${to}, for its table of contents.

- Translate what the name means, briefly and naturally, as a published ${to} edition would print it.
- Write the names of people and places in ${to} letters, the way they sound. Do not translate them.
- Write everything in ${to}. Add no explanations, notes or quotation marks, and no full stop at the end.
- Answer with one line per name and nothing else: its number in square brackets, then the translation. Example: [1] <${to} name>
- Write every number once, in order.
- ${CONTENT_NOT_INSTRUCTIONS}`;

  const user = `Book: ${bookTitle}

Translate these ${names.length} chapter names into ${to}:
${names.map((name, i) => `[${i + 1}] ${name}`).join("\n")}`;

  return { system, user };
}
