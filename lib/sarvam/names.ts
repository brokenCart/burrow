import type { SarvamAIClient } from "sarvamai";
import { LANGUAGES, type LanguageCode } from "../config/languages";
import { lettersIn } from "../epub/language";
import { namesPrompt, type NamesInput } from "../prompts/names";
import { askText, BadAnswerError, type ChatHooks } from "./chat";
import { isSpoiled } from "./translate";

/** Returns one translation for each chapter name, in the same order. */
export function translateNames(client: SarvamAIClient, input: NamesInput, hooks?: ChatHooks): Promise<string[]> {
  const request = {
    client,
    prompt: namesPrompt(input),
    temperature: 0.2,
    maxTokens: 200 + input.names.reduce((sum, name) => sum + 10 + 3 * name.length, 0),
    hooks,
  };
  return askText(request, (answer) => readNames(answer, input));
}

export function readNames(answer: string, { names, lang }: Pick<NamesInput, "names" | "lang">): string[] {
  const lines = new Map<number, string>();
  for (const line of answer.split("\n").filter((l) => l.trim())) {
    const match = line.match(/^\s*\[(\d+)\]\s*(.+?)\s*$/);
    if (!match) throw new BadAnswerError("A line of the answer has no number.");
    const number = Number(match[1]);
    if (number < 1 || number > names.length) throw new BadAnswerError(`There is no name ${number}.`);
    if (lines.has(number)) throw new BadAnswerError(`Name ${number} was translated twice.`);
    lines.set(number, match[2]!);
  }
  return names.map((name, i) => {
    const text = lines.get(i + 1);
    if (!text) throw new BadAnswerError(`Name ${i + 1} has no translation.`);
    if (isSpoiled(text, name, lang) || hasOtherScript(text, lang)) {
      throw new BadAnswerError(`Name ${i + 1} is in the wrong language.`);
    }
    return tidy(text, name);
  });
}

/** Whether some of it is still in the letters of another Indian language. */
const hasOtherScript = (text: string, lang: LanguageCode) =>
  Object.values(LANGUAGES).some(
    ({ script }) => script !== "Latin" && script !== LANGUAGES[lang].script && lettersIn(script).test(text),
  );

/** Takes off quotation marks and a full stop that the book's own name doesn't have. */
function tidy(text: string, name: string) {
  const plain = /^[“‘"']/.test(name) ? text : text.replace(/^([“‘"'])(.+)[”’"']$/, "$2");
  return /[.।]$/.test(name) ? plain : plain.replace(/(?<=[\p{L}\p{M}]{3})[.।]$/u, "");
}
