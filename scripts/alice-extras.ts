/**
 * Prepares the word meanings and card audio for the Alice demo with Sarvam, so
 * that neither needs a live call. Finished work is kept, so a run can be repeated.
 * The languages come last, Hindi if none is given.
 *
 *   npm run alice-extras -- meanings ta bn   word meanings
 *   npm run alice-extras -- audio ta bn      one MP3 for each card
 *   npm run alice-extras -- timings ta bn    when each word is spoken (needs ffprobe)
 */
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { RUPEES } from "../lib/config/limits";
import { LANGUAGES, type LanguageCode } from "../lib/config/languages";
import { VOICES } from "../lib/config/voices";
import { splitSentences } from "../lib/epub/sentences";
import type { DefineInput } from "../lib/prompts/define";
import { createSarvamClient } from "../lib/sarvam/chat";
import { defineWords } from "../lib/sarvam/define";
import { hearWords } from "../lib/sarvam/listen";
import { speak } from "../lib/sarvam/speak";
import { cardSpeech, type HeardWord, wordStarts } from "../lib/spoken";
import type { Card, Chapter, Translation } from "../lib/types";
import { type Meanings, wordKey, wordsIn } from "../lib/words";
import { openBudget } from "./budget";

const DIR = "public/books/alice";
const BATCH_WORDS = 30;
const AT_ONCE = 4;

const [mode, ...rest] = process.argv.slice(2);
const wrong = rest.find((lang) => !(lang in LANGUAGES));
if (wrong) throw new Error(`Unknown language: ${wrong}`);
const langs = (rest.length ? rest : ["hi"]) as LanguageCode[];
const apiKey = process.env.SARVAM_API_KEY;
if (!apiKey) throw new Error("SARVAM_API_KEY is not set in .env.local.");
const client = createSarvamClient(apiKey);
const budget = await openBudget();

const readJson = async <T>(path: string) => JSON.parse(await readFile(path, "utf8")) as T;
const chapter = await readJson<Chapter>(`${DIR}/c1.json`);
type Made = { translations: Translation[]; cards: Card[] };
const readMade = (lang: LanguageCode) => readJson<Made>(`${DIR}/c1.${lang}.json`);
const originals = new Map(
  chapter.blocks.flatMap((block) => (block.type === "p" ? block.sentences.map((s) => [s.id, s.text] as const) : [])),
);

/** Each distinct word, listed under the first sentence or card that uses it. */
function batches({ translations, cards }: Made, lang: LanguageCode, wordLang: LanguageCode, done: Record<string, unknown>) {
  const seen = new Set(Object.keys(done));
  const result: DefineInput["sentences"][] = [];
  let count = Infinity;
  const texts: { original?: string; translation: string }[] = translations.map(({ sentenceId, text: translation }) => ({
    original: originals.get(sentenceId)!,
    translation,
  }));
  // The cards say things in their own words, always in the reader's language, so there is no original to match.
  if (wordLang === lang) {
    for (const text of cards.flatMap(({ headline, body }) => [headline, body])) {
      texts.push(...splitSentences(text, lang).map((range) => ({ translation: text.slice(...range) })));
    }
  }
  for (const { original, translation } of texts) {
    const words: string[] = [];
    for (const { text } of wordsIn((wordLang === "en" && original) || translation, wordLang)) {
      const key = wordKey(text);
      if (seen.has(key)) continue;
      seen.add(key);
      words.push(text);
    }
    for (let i = 0; i < words.length; i += BATCH_WORDS) {
      const some = words.slice(i, i + BATCH_WORDS);
      if (count + some.length > BATCH_WORDS) {
        result.push([]);
        count = 0;
      }
      result.at(-1)!.push({ original, translation, words: some });
      count += some.length;
    }
  }
  return result.map((sentences) => ({ wordLang, sentences }));
}

async function makeMeanings(lang: LanguageCode) {
  const path = `${DIR}/c1.${lang}.meanings.json`;
  const made = await readMade(lang);
  const saved: Meanings = existsSync(path) ? await readJson<Meanings>(path) : {};
  const wordLangs: LanguageCode[] = lang === "en" ? ["en"] : [lang, "en"];
  const todo = wordLangs.flatMap((wordLang) => batches(made, lang, wordLang, (saved[wordLang] ??= {})));

  const worker = async () => {
    for (let batch = todo.shift(); batch; batch = todo.shift()) {
      const { wordLang, sentences } = batch;
      try {
        const meanings = await defineWords(
          client,
          { bookTitle: "Alice's Adventures in Wonderland", sourceLang: "en", lang, wordLang, sentences },
          budget.hooks,
        );
        sentences
          .flatMap((s) => s.words)
          .forEach((word, i) => {
            const { match, text } = meanings[i]!;
            // Between English and English there is nothing to match.
            saved[wordLang]![wordKey(word)] = match && lang !== "en" ? { match, text } : { text };
          });
        await writeFile(path, JSON.stringify(saved, null, 1) + "\n");
      } catch (error) {
        // The words stay undone, and the next run tries them again.
        console.error(`${lang}, ${wordLang} words: ${(error as Error).message}`);
        process.exitCode = 1;
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  console.log(wordLangs.map((l) => `${lang}: ${Object.keys(saved[l]!).length} ${LANGUAGES[l].english} words`).join(", "));
}

async function makeAudio(lang: LanguageCode) {
  await mkdir(`${DIR}/audio`, { recursive: true });
  for (const card of (await readMade(lang)).cards) {
    const path = `${DIR}/audio/${card.id}.${lang}.mp3`;
    if (existsSync(path)) continue;
    const text = cardSpeech(card);
    budget.spend(text.length * RUPEES.perCharacterSpoken);
    await writeFile(path, await speak(client, text, lang, VOICES[lang]));
  }
  console.log(`${lang}: audio done`);
}

async function makeTimings(lang: LanguageCode) {
  const { cards } = await readMade(lang);
  const timings: Record<string, number[]> = {};
  await mkdir("scripts/output/heard", { recursive: true });
  for (const card of cards) {
    const audio = `${DIR}/audio/${card.id}.${lang}.mp3`;
    const probe = ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio];
    const duration = Number(execFileSync("ffprobe", probe, { encoding: "utf8" }));
    if (duration >= 30) throw new Error(`${audio} is ${duration} seconds long. Sarvam times at most 30.`);
    // Kept as heard, so that the matching can change without paying again.
    const path = `scripts/output/heard/${card.id}.${lang}.json`;
    if (!existsSync(path)) {
      budget.spend(Math.ceil(duration) * RUPEES.perSecondHeard);
      await writeFile(path, JSON.stringify(await hearWords(client, await readFile(audio), lang), null, 1) + "\n");
    }
    timings[card.id] = wordStarts(cardSpeech(card), await readJson<HeardWord[]>(path), duration);
  }
  const lines = cards.map((card) => `  "${card.id}": ${JSON.stringify(timings[card.id])}`);
  await writeFile(`${DIR}/c1.${lang}.timings.json`, `{\n${lines.join(",\n")}\n}\n`);
  console.log(`${lang}: timings done`);
}

const work = { meanings: makeMeanings, audio: makeAudio, timings: makeTimings }[mode ?? ""];
if (!work) throw new Error('Say "meanings", "audio" or "timings".');
try {
  // Side by side, in one process: they share the budget and its pace.
  await Promise.all(
    langs.map((lang) =>
      work(lang).catch((error: Error) => {
        // The other languages can still be made, and the next run goes on from here.
        console.error(`${lang}: failed. ${error.message}`);
        process.exitCode = 1;
      }),
    ),
  );
} finally {
  console.log(`\n${budget.report()}`);
}
