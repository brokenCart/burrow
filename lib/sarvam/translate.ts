import type { SarvamAIClient } from "sarvamai";
import type { LanguageCode } from "../config/languages";
import { translatePrompt, type TranslateInput } from "../prompts/translate";
import type { Translation } from "../types";
import { tidyTranslation } from "../punctuation";
import { askText, BadAnswerError, type ChatHooks } from "./chat";

/** Returns one translation for each sentence, in the same order. */
export function translateSentences(
  client: SarvamAIClient,
  input: TranslateInput,
  hooks?: ChatHooks,
): Promise<Translation[]> {
  const { sentences, lang } = input;
  const request = {
    client,
    prompt: translatePrompt(input),
    temperature: 0.4,
    maxTokens: 400 + 3 * sentences.reduce((sum, s) => sum + s.text.length, 0),
    hooks,
  };

  return askText(request, (answer) => {
    const lines = readLines(answer);
    const ids = new Set(sentences.map((s) => s.id));
    const unknown = [...lines.keys()].find((id) => !ids.has(id));
    if (unknown) throw new BadAnswerError(`There is no sentence "${unknown}".`);

    return sentences.map((s) => {
      const text = lines.get(s.id);
      if (!text) throw new BadAnswerError(`${s.id} has no translation.`);
      if (isSpoiled(text, s.text, lang)) {
        throw new BadAnswerError(`The translation of ${s.id} has stray text in it.`);
      }
      return { sentenceId: s.id, lang, text: tidyTranslation(text, s.text, lang) };
    });
  });
}

/**
 * Reads lines such as "[c1-p4-s2] …" into a map from ID to text. The model sometimes translates the book's
 * title or the sentences before these first, without an ID. That is skipped, but a line without
 * an ID further on isn't, because it can be the rest of a sentence.
 */
function readLines(answer: string): Map<string, string> {
  const lines = new Map<string, string>();
  for (const line of answer.split("\n").filter((l) => l.trim())) {
    const match = line.match(/^\s*\[([^\]]+)\]\s*(.+)$/);
    if (!match && !lines.size) continue;
    if (!match) throw new BadAnswerError("A line of the answer has no sentence ID.");
    const [, id, text] = match as unknown as [string, string, string];
    if (lines.has(id)) throw new BadAnswerError(`${id} was translated twice.`);
    lines.set(id, text.trim());
  }
  return lines;
}

/**
 * Catches English words that slipped in. Web addresses, and words with capitals such as
 * "Alice" or "eBook", may be from the source.
 */
export function isSpoiled(translation: string, source: string, lang: LanguageCode): boolean {
  if (lang === "en") return false;
  const rest = translation.replace(/[\w-]+(?:[.@/:]+[\w-]+)+/g, (address) => (source.includes(address) ? "" : address));
  const words = rest.match(/[A-Za-z]{3,}/g) ?? [];
  return words.some((word) => /^[a-z]+$/.test(word) || !source.includes(word));
}
