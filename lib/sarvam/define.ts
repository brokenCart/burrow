import type { SarvamAIClient } from "sarvamai";
import { definePrompt, type DefineInput } from "../prompts/define";
import type { Meaning } from "../words";
import { askText, BadAnswerError, type ChatHooks } from "./chat";

/** Returns one meaning for each word, in the order the words were given. */
export function defineWords(client: SarvamAIClient, input: DefineInput, hooks?: ChatHooks): Promise<Meaning[]> {
  const words = input.sentences.flatMap((sentence) => sentence.words);
  const request = {
    client,
    prompt: definePrompt(input),
    temperature: 0.2,
    maxTokens: 200 + 100 * words.length,
    hooks,
  };
  return askText(request, (answer) => readMeanings(answer, words, input));
}

export function readMeanings(
  answer: string,
  words: string[],
  { lang, sourceLang, wordLang }: Pick<DefineInput, "lang" | "sourceLang" | "wordLang">,
): Meaning[] {
  const lines = new Map<number, Meaning>();
  for (const line of answer.split("\n").filter((l) => l.trim())) {
    // The model sometimes writes a second = where the | belongs.
    const parts = line.match(/^\s*\[?(\d+)\]?[^=|]*=\s*([^=|]*)[=|]\s*(.+?)\s*$/);
    // The model sometimes goes on to other words in the sentence. Nobody asked about those.
    if (lines.size >= words.length) break;
    if (!parts) throw new BadAnswerError(`A line of the answer has the wrong form: ${line.slice(0, 80)}`);
    const match = parts[2]!.trim();
    lines.set(Number(parts[1]), { ...(/^[-–—]?$/.test(match) ? {} : { match }), text: parts[3]! });
  }

  const matchLang = wordLang === lang ? sourceLang : lang;
  const matches = [...lines.values()].flatMap((meaning) => meaning.match ?? []);
  const wrong = matches.filter((match) => !inScript(match, matchLang)).length;
  if (wrong > matches.length / 4) throw new BadAnswerError("Most matches are in the wrong language.");

  return words.map((word, i) => {
    const meaning = lines.get(i + 1);
    if (!meaning) throw new BadAnswerError(`"${word}" has no meaning.`);
    if (!inScript(meaning.text, lang)) throw new BadAnswerError(`The meaning of "${word}" is in the wrong language.`);
    // A match in the wrong language is worse than none.
    return meaning.match && inScript(meaning.match, matchLang) ? meaning : { text: meaning.text };
  });
}

/** Only tells Latin script from the others, which is where the model slips. */
const inScript = (text: string, lang: string) =>
  lang === "en" ? !/[\u0900-\u0dff]/.test(text) : /[\u0900-\u0dff]/.test(text) && !/[a-z]{3,}/i.test(text);
