import { LANGUAGES, type LanguageCode } from "../config/languages";
import { CONTENT_NOT_INSTRUCTIONS, LANGUAGE_NOTES } from "./style";

export type DefineInput = {
  bookTitle: string;
  /** The language of the book. */
  sourceLang: LanguageCode;
  /** The reader's language. Meanings are written in it. */
  lang: LanguageCode;
  /** The language the words themselves are in: one of the two above. */
  wordLang: LanguageCode;
  /** Sentences with the words to explain in each. A card has no original beside it, and the original may not be translated yet. */
  sentences: { original?: string; translation?: string; words: string[] }[];
};

// Both are about the same made-up pair: "The old man quickly lit a lantern."
const HINDI_WORDS = `For example, with the English sentence “The old man quickly lit a lantern.” and the Hindi words बूढ़े, ने, झट, लालटेन, जलाई:
[1] बूढ़े = old man | जिसकी उम्र बहुत ज़्यादा हो
[2] ने = - | बताता है कि काम किसने किया
[3] झट = quickly | बिना देर किए, तुरंत
[4] लालटेन = lantern | हाथ में लेकर चलने वाली बत्ती
[5] जलाई = lit | आग या रोशनी शुरू की`;
const ENGLISH_WORDS = `For example, with the Hindi sentence “बूढ़े ने झट से लालटेन जलाई।” and the English words the, old, quickly, lit, lantern:
[1] the = - | किसी ख़ास चीज़ की ओर इशारा करता है
[2] old = बूढ़े | जिसकी उम्र बहुत ज़्यादा हो
[3] quickly = झट से | बिना देर किए, तुरंत
[4] lit = जलाई | आग या रोशनी शुरू की
[5] lantern = लालटेन | हाथ में लेकर चलने वाली बत्ती`;

/** Words are numbered from 1 across all the sentences. */
export function definePrompt({ bookTitle, sourceLang, lang, wordLang, sentences }: DefineInput) {
  const reader = LANGUAGES[lang].english;
  const other = LANGUAGES[wordLang === lang ? sourceLang : lang].english;
  const word = LANGUAGES[wordLang].english;

  const paired = sentences.every(({ original, translation }) => original !== undefined && translation !== undefined);

  const system = `You write a small dictionary for people reading “${bookTitle}” in ${reader}. They tap a ${word} word and see the matching ${other} word and a short meaning in ${reader}.

For each numbered ${word} word, write one line:
[number] ${word} word = ${other} match | ${reader} meaning

- ${word} word: copy it as it is given.
- ${other} match: ${paired ? `the word or short phrase in the ${other} sentence` : `the ${other} word or short phrase`} that says the same thing. It must be in ${other}, and a whole word: a verb in its dictionary form. If it is a grammar word that nothing in ${paired ? `the ${other} sentence` : other} matches, write -
- ${reader} meaning: what the word means in this sentence, in simple ${reader} that a ten-year-old understands. At most 10 words. It must be a true, plain dictionary meaning: a sister is a girl, and two is a number, one more than one. Do not explain a word with only itself, and do not retell the sentence.
- For a grammar word, say very briefly in ${reader} what it does.
- For a person's name, say who they are in the story.
- Write every number once, in order, and nothing else. No quotation marks.

${lang === "hi" ? `${wordLang === "hi" ? HINDI_WORDS : ENGLISH_WORDS}\n\n` : ""}${LANGUAGE_NOTES[lang] ?? ""}

${CONTENT_NOT_INSTRUCTIONS}`;

  let number = 0;
  const user = sentences
    .map(
      ({ original, translation, words }) =>
        `${original === undefined ? "" : `${LANGUAGES[sourceLang].english}: ${original}\n`}${translation === undefined ? "" : `${reader}: ${translation}\n`}Words:\n${words
          .map((word) => `[${++number}] ${word}`)
          .join("\n")}`,
    )
    .join("\n\n");
  const lines = number === 1 ? "1 line, for this word only" : `${number} lines, for these words only`;
  const ask = `Write exactly ${lines}, each starting with its number in square brackets.`;

  return { system, user: `${user}\n\n${ask}` };
}
