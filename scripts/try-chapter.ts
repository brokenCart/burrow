/**
 * Makes cards and translations for Chapter 1 of Alice with Sarvam, then writes
 * JSON and a side-by-side page to check. The languages come last, Hindi if none
 * is given. Finished translations are kept: delete the file to make them again.
 *
 *   npm run try-chapter -- all ta bn     cards and translations
 *   npm run try-chapter -- cards ta      only the cards; they use the saved translations
 *   npm run try-chapter -- page ta       rebuild the page without calling Sarvam
 *   npm run try-chapter -- publish ta    copy the checked result into the app
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { pickImages } from "../lib/cards";
import { LANGUAGES, type LanguageCode } from "../lib/config/languages";
import { parseEpub } from "../lib/epub/parse";
import { ALICE_LINE_NOTES, ALICE_NOTES, ALICE_STYLE_NOTES, ALICE_TRANSLATION_NOTES } from "../lib/prompts/alice";
import { makeCards } from "../lib/sarvam/cards";
import { createSarvamClient } from "../lib/sarvam/chat";
import { translateSentences } from "../lib/sarvam/translate";
import type { Card, Sentence, Translation } from "../lib/types";
import { openBudget } from "./budget";
import { reviewPage } from "./review-page";

const OUT = "scripts/output";
const APP = "public/books/alice";
const CARD_BATCH = 40;
const TRANSLATE_BATCH = 12;

const [mode = "all", ...rest] = process.argv.slice(2);
if (!["all", "cards", "translate", "page", "publish"].includes(mode)) throw new Error(`Unknown mode: ${mode}`);
const wrong = rest.find((lang) => !(lang in LANGUAGES));
if (wrong) throw new Error(`Unknown language: ${wrong}`);
const langs = (rest.length ? rest : ["hi"]) as LanguageCode[];

const dom = new (new JSDOM().window.DOMParser)();
const { book, readImage } = await parseEpub(await readFile("books/alice.epub"), "alice", dom);
const chapter = book.chapters[0]!;
const paragraphs = chapter.blocks.filter((b) => b.type === "p").map((b) => b.sentences);
const sentences = paragraphs.flat();
const textOf = new Map(sentences.map((s) => [s.id, s.text]));

const apiKey = process.env.SARVAM_API_KEY;
if (!apiKey) throw new Error("SARVAM_API_KEY is not set in .env.local.");
const client = createSarvamClient(apiKey);
const budget = await openBudget();
/** Fills batches with whole paragraphs, so that scenes and dialogue are not cut. */
function batches(size: number) {
  const result: (typeof sentences)[] = [];
  for (const paragraph of paragraphs) {
    const last = result.at(-1);
    if (last && last.length + paragraph.length <= size) last.push(...paragraph);
    else result.push([...paragraph]);
  }
  return result;
}

const readJson = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(`${OUT}/${name}`, "utf8")) as T;
const writeJson = (name: string, value: unknown) =>
  writeFile(`${OUT}/${name}`, JSON.stringify(value, null, 2) + "\n");

async function generateCards(lang: LanguageCode, translations: Translation[]): Promise<Card[]> {
  const shared = { bookTitle: book.title, lang, bookNotes: ALICE_NOTES[lang] };
  const cards = await Promise.all(
    batches(CARD_BATCH).map(async (batch) => {
      const ids = new Set(batch.map((s) => s.id));
      const { cards, error } = await makeCards(
        client,
        {
          ...shared,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          sentences: batch,
          translations: translations.filter((t) => ids.has(t.sentenceId)),
        },
        { chat: budget.hooks, reserve: budget.reserve },
      );
      if (error) throw error;
      return cards;
    }),
  );
  return pickImages(chapter, cards.flat());
}

const notesFor = (batch: Sentence[]) =>
  [
    ALICE_STYLE_NOTES,
    "What some of these sentences mean:",
    ...batch.flatMap(({ id }) => (ALICE_LINE_NOTES[id] ? [`- [${id}] ${ALICE_LINE_NOTES[id]}`] : [])),
  ].join("\n");

/** One batch after another, since each sees the translation just before it. */
async function generateTranslations(lang: LanguageCode): Promise<void> {
  const file = `translations.${lang}.json`;
  // Alice is an English book, so there is nothing to translate.
  if (lang === book.sourceLang) {
    return writeJson(file, sentences.map(({ id, text }) => ({ sentenceId: id, lang, text })));
  }
  const done = existsSync(`${OUT}/${file}`) ? await readJson<Translation[]>(file) : [];
  for (const batch of batches(TRANSLATE_BATCH)) {
    if (done.some((t) => t.sentenceId === batch[0]!.id)) continue;
    const start = done.length;
    const input = {
      bookTitle: book.title,
      lang,
      bookNotes: `${ALICE_NOTES[lang] ?? ""}\n${ALICE_TRANSLATION_NOTES[lang] ?? notesFor(batch)}`,
      sentences: batch,
      before: done.slice(-4).map((t) => ({ text: textOf.get(t.sentenceId)!, translation: t.text })),
      after: sentences.slice(start + batch.length, start + batch.length + 2).map((s) => s.text),
    };
    let translations = await translateSentences(client, input, budget.hooks);
    // Alice's labels are in capitals, which the usual check for leftover English lets through.
    for (let tries = 1; translations.some((t) => /[A-Za-z]/.test(t.text)); tries++) {
      if (tries === 4) throw new Error(`English was left in ${batch[0]!.id} to ${batch.at(-1)!.id}.`);
      translations = await translateSentences(client, input, budget.hooks);
    }
    done.push(...translations);
    await writeJson(file, done);
  }
}

async function make(lang: LanguageCode) {
  // Translations come first: the cards take their words and quotations from them.
  if (mode === "all" || mode === "translate") await generateTranslations(lang);
  if (mode === "translate") return;
  const translations = await readJson<Translation[]>(`translations.${lang}.json`);
  if (mode === "all" || mode === "cards") {
    await writeJson(`cards.${lang}.json`, await generateCards(lang, translations));
  }
  const cards = await readJson<Card[]>(`cards.${lang}.json`);
  if (mode === "publish") {
    await writeFile(`${APP}/c1.${lang}.json`, JSON.stringify({ translations, cards }, null, 2) + "\n");
  } else {
    await writeFile(`${OUT}/review.${lang}.html`, reviewPage({ book, chapter, cards, translations, lang }));
  }
}

await mkdir(`${OUT}/images`, { recursive: true });
try {
  await writeJson("chapter.json", chapter);
  for (const block of chapter.blocks) {
    if (block.type === "img") await writeFile(`${OUT}/images/${block.id}.jpg`, await readImage(block.src));
  }
  // Side by side, in one process: they share the budget and its pace.
  await Promise.all(
    langs.map((lang) =>
      make(lang).then(
        () => console.log(`${lang}: done, ₹${budget.total.rupees.toFixed(2)} so far`),
        (error: Error) => {
          // The other languages can still be made, and the next run goes on from here.
          console.error(`${lang}: failed. ${error.message}`);
          process.exitCode = 1;
        },
      ),
    ),
  );
} finally {
  console.log(`\n${budget.report()}`);
}
