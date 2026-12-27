import type { SarvamAIClient } from "sarvamai";
import { LANGUAGES, type LanguageCode } from "../config/languages";
import { RUPEES } from "../config/limits";
import { lettersIn } from "../epub/language";
import { namesPrompt, type NamesInput } from "../prompts/names";
import type { Spending } from "../usage";
import { askText, BadAnswerError, type ChatHooks, toSarvamError } from "./chat";
import { areSameNames } from "./prism";
import { isSpoiled } from "./translate";

/**
 * What testing on 27 December 2026 showed about sarvam-translate:v1 and names:
 * - It translates a few at once well, with an empty line between them. In a list of 20 or 40 it
 *   only spells English names out: "द साइक्लोन" in place of "चक्रवात".
 * - Now and then it adds a remark such as "Here is the translation", or turns a name into
 *   another word: "गोदान" became "New".
 */
const AT_ONCE = 5;

/**
 * Returns one translation for each name, in the same order. A few can be missing: null.
 * Sarvam Translate makes them, Prism compares each with its original, and the language model,
 * which is told about the book, is asked for the ones that didn't come out right.
 */
export async function translateNames(client: SarvamAIClient, input: NamesInput, spending: Spending): Promise<(string | null)[]> {
  const { names, lang } = input;
  const groups = Array.from({ length: Math.ceil(names.length / AT_ONCE) }, (_, i) => names.slice(i * AT_ONCE, (i + 1) * AT_ONCE));
  const made = (await Promise.all(groups.map((group) => translateGroup(client, group, input, spending)))).flat();

  const result = made.map((text, i) => checkName(text, names[i]!, lang));
  const pairs = result.flatMap((translation, i) => (translation ? [{ i, original: names[i]!, translation }] : []));
  if (pairs.length) {
    const same = await areSameNames(client, pairs.map(({ original, translation }) => ({ original, translation })), spending.reserve);
    pairs.forEach(({ i }, n) => same[n] || (result[i] = null));
  }

  const left = names.filter((_, i) => result[i] === null);
  if (!left.length) return result;
  const again = await askForNames(client, { ...input, names: left }, spending.chat).catch((error: unknown) => {
    // The others are paid for already. With none at all, the app has to be told.
    if (left.length === names.length) throw error;
    return left.map(() => null);
  });
  return result.map((name) => name ?? again.shift()!);
}

async function translateGroup(client: SarvamAIClient, names: string[], { sourceLang, lang }: NamesInput, { reserve }: Spending) {
  const text = names.join("\n\n");
  const settle = await reserve(text.length * RUPEES.perCharacterTranslated);
  let translated: string[];
  try {
    const response = await client.text.translate({
      input: text,
      source_language_code: LANGUAGES[sourceLang].speech,
      target_language_code: LANGUAGES[lang].speech,
      model: "sarvam-translate:v1",
    });
    translated = response.translated_text.trim().split(/\n\s*\n/);
  } catch (error) {
    await settle(0);
    throw toSarvamError(error);
  }
  // With one too many or too few, nobody can tell which belongs to which.
  return translated.length === names.length ? translated : names.map(() => undefined);
}

/** Asks the language model. This is worse at translating what a name means, but it knows many books. */
function askForNames(client: SarvamAIClient, input: NamesInput, hooks: ChatHooks): Promise<(string | null)[]> {
  const request = {
    client,
    prompt: namesPrompt(input),
    temperature: 0.2,
    maxTokens: 200 + input.names.reduce((sum, name) => sum + 10 + 3 * name.length, 0),
    hooks,
  };
  return askText(request, (answer) => readNames(answer, input));
}

export function readNames(answer: string, { names, lang }: Pick<NamesInput, "names" | "lang">): (string | null)[] {
  const lines = new Map<number, string>();
  for (const line of answer.split("\n").filter((l) => l.trim())) {
    const match = line.match(/^\s*\[(\d+)\]\s*(.+?)\s*$/);
    if (!match) throw new BadAnswerError("A line of the answer has no number.");
    const number = Number(match[1]);
    if (number < 1 || number > names.length) throw new BadAnswerError(`There is no name ${number}.`);
    if (lines.has(number)) throw new BadAnswerError(`Name ${number} was translated twice.`);
    lines.set(number, match[2]!);
  }
  const result = names.map((name, i) => {
    return checkName(lines.get(i + 1), name, lang);
  });
  // One bad name in a long list shouldn't lose the others.
  const bad = result.filter((name) => name === null).length;
  if (bad > names.length / 4) throw new BadAnswerError(`${bad} names are missing or in the wrong language.`);
  return result;
}

/** The translation without marks that don't belong to it, or null if it can't be right. */
const checkName = (text: string | undefined, name: string, lang: LanguageCode) =>
  !text?.trim() || /\n/.test(text.trim()) || isSpoiled(text, name, lang) || hasOtherScript(text, lang) ? null : tidy(text.trim(), name);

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
