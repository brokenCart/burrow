/**
 * Prepares the word meanings and card audio for the Alice demo with Sarvam, so
 * that neither needs a live call. Finished work is kept, so a run can be repeated.
 *
 *   npm run alice-extras -- meanings [batches]   word meanings, or only the first few batches
 *   npm run alice-extras -- audio                one MP3 for each card
 *   npm run alice-extras -- timings              when each word is spoken (needs ffprobe)
 */
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { RUPEES } from "../lib/config/limits";
import { VOICES } from "../lib/config/voices";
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
const MEANINGS = `${DIR}/c1.hi.meanings.json`;
const TIMINGS = `${DIR}/c1.hi.timings.json`;
const BATCH_WORDS = 30;
const AT_ONCE = 4;

const [mode, limit] = process.argv.slice(2);
const apiKey = process.env.SARVAM_API_KEY;
if (!apiKey) throw new Error("SARVAM_API_KEY is not set in .env.local.");
const client = createSarvamClient(apiKey);
const budget = await openBudget();

const readJson = async <T>(path: string) => JSON.parse(await readFile(path, "utf8")) as T;
const chapter = await readJson<Chapter>(`${DIR}/c1.json`);
const { translations, cards } = await readJson<{ translations: Translation[]; cards: Card[] }>(`${DIR}/c1.hi.json`);
const originals = new Map(
  chapter.blocks.flatMap((block) => (block.type === "p" ? block.sentences.map((s) => [s.id, s.text] as const) : [])),
);

/** Each distinct word, listed under the first sentence that uses it. */
function batches(wordLang: "hi" | "en", done: Record<string, unknown>) {
  const seen = new Set(Object.keys(done));
  const result: DefineInput["sentences"][] = [];
  let count = Infinity;
  for (const { sentenceId, text: translation } of translations) {
    const original = originals.get(sentenceId)!;
    const words: string[] = [];
    for (const { text } of wordsIn(wordLang === "hi" ? translation : original, wordLang)) {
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

async function makeMeanings() {
  const saved: Meanings = existsSync(MEANINGS) ? await readJson<Meanings>(MEANINGS) : {};
  const hi = (saved.hi ??= {});
  const en = (saved.en ??= {});
  const a = batches("hi", hi);
  const b = batches("en", en);
  // Alternate, so that a short trial run covers both languages.
  const queue = a.flatMap((batch, i) => [batch, ...(b[i] ? [b[i]] : [])]).concat(b.slice(a.length));
  console.log(`${queue.length} batches to do`);
  const todo = queue.slice(0, limit ? Number(limit) : undefined);

  const worker = async () => {
    for (let batch = todo.shift(); batch; batch = todo.shift()) {
      const { wordLang, sentences } = batch;
      try {
        const meanings = await defineWords(
          client,
          { bookTitle: "Alice's Adventures in Wonderland", sourceLang: "en", lang: "hi", wordLang, sentences },
          budget.hooks,
        );
        sentences
          .flatMap((s) => s.words)
          .forEach((word, i) => ((wordLang === "hi" ? hi : en)[wordKey(word)] = meanings[i]!));
        await writeFile(MEANINGS, JSON.stringify(saved, null, 1) + "\n");
      } catch (error) {
        // The words stay undone, and the next run tries them again.
        console.error(`Failed: ${(error as Error).message}`);
        process.exitCode = 1;
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  console.log(`Saved ${Object.keys(hi).length} Hindi and ${Object.keys(en).length} English words`);
}

async function makeAudio() {
  await mkdir(`${DIR}/audio`, { recursive: true });
  await Promise.all(
    cards.map(async (card) => {
      const path = `${DIR}/audio/${card.id}.hi.mp3`;
      if (existsSync(path)) return;
      const text = cardSpeech(card);
      budget.spend(text.length * RUPEES.perCharacterSpoken);
      await writeFile(path, await speak(client, text, "hi", VOICES.hi));
      console.log(`Wrote ${path}`);
    }),
  );
}

async function makeTimings() {
  const timings: Record<string, number[]> = {};
  await mkdir("scripts/output/heard", { recursive: true });
  await Promise.all(
    cards.map(async (card) => {
      const audio = `${DIR}/audio/${card.id}.hi.mp3`;
      const probe = ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio];
      const duration = Number(execFileSync("ffprobe", probe, { encoding: "utf8" }));
      // Kept as heard, so that the matching can change without paying again.
      const path = `scripts/output/heard/${card.id}.hi.json`;
      if (!existsSync(path)) {
        budget.spend(Math.ceil(duration) * RUPEES.perSecondHeard);
        await writeFile(path, JSON.stringify(await hearWords(client, await readFile(audio), "hi"), null, 1) + "\n");
      }
      timings[card.id] = wordStarts(cardSpeech(card), await readJson<HeardWord[]>(path), duration);
    }),
  );
  const lines = cards.map((card) => `  "${card.id}": ${JSON.stringify(timings[card.id])}`);
  await writeFile(TIMINGS, `{\n${lines.join(",\n")}\n}\n`);
  console.log(`Wrote ${TIMINGS}`);
}

try {
  if (mode === "meanings") await makeMeanings();
  else if (mode === "audio") await makeAudio();
  else if (mode === "timings") await makeTimings();
  else throw new Error('Say "meanings", "audio" or "timings".');
} finally {
  console.log(`\n${budget.report()}`);
}
