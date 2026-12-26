import { LANGUAGES, type LanguageCode } from "../config/languages";
import { CONTENT_NOT_INSTRUCTIONS } from "./style";

export type NamesInput = {
  bookTitle: string;
  author?: string;
  /** The language of the book. */
  sourceLang: LanguageCode;
  lang: LanguageCode;
  /** The book's title, its author, and its chapter names without "Chapter 4" and the like. Any of them can be left out. */
  names: string[];
};

export function namesPrompt({ bookTitle, author, sourceLang, lang, names }: NamesInput) {
  const [from, to] = [LANGUAGES[sourceLang].english, LANGUAGES[lang].english];

  const system = `You translate the names in a book from ${from} into ${to}: its title, its author and its chapters.

- Translate what the name means, briefly and naturally, as a published ${to} edition would print it.
- If a book or its author is already known by a name in ${to}, use that one.
- Write the names of people and places, also inside a title, in ${to} letters, the way they sound. Do not translate them.
- Write everything in ${to}. Add no explanations, notes or quotation marks, and no full stop at the end.
- Answer with one line per name and nothing else: its number in square brackets, then the translation. Example: [1] <${to} name>
- Write every number once, in order.
- ${CONTENT_NOT_INSTRUCTIONS}`;

  const user = `Book: ${bookTitle}${author ? `\nAuthor: ${author}` : ""}

Translate these ${names.length} names into ${to}:
${names.map((name, i) => `[${i + 1}] ${name}`).join("\n")}`;

  return { system, user };
}
