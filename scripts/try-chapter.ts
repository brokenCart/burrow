/**
 * Makes Hindi cards and translations for Chapter 1 of Alice with Sarvam, then
 * writes JSON and a side-by-side page to check.
 *
 *   npm run try-chapter            cards and translations
 *   npm run try-chapter -- cards   only the cards; they use the saved translations
 *   npm run try-chapter -- page    rebuild the page without calling Sarvam
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { pickImages } from "../lib/cards";
import { parseEpub } from "../lib/epub/parse";
import { ALICE_NOTES, ALICE_TRANSLATION_NOTES } from "../lib/prompts/alice";
import { makeCards } from "../lib/sarvam/cards";
import { createSarvamClient } from "../lib/sarvam/chat";
import { translateSentences } from "../lib/sarvam/translate";
import type { Card, Translation } from "../lib/types";
import { openBudget } from "./budget";
import { reviewPage } from "./review-page";

const LANG = "hi";
const OUT = "scripts/output";
const CARD_BATCH = 40;
const TRANSLATE_BATCH = 12;

const mode = process.argv[2] ?? "all";
if (!["all", "cards", "translate", "page"].includes(mode)) throw new Error(`Unknown mode: ${mode}`);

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
const shared = { bookTitle: book.title, lang: LANG, bookNotes: ALICE_NOTES[LANG] } as const;

const allNotes = `${ALICE_NOTES[LANG]}\n${ALICE_TRANSLATION_NOTES[LANG]}`;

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

async function generateCards(translations: Translation[]): Promise<Card[]> {
  const cards = await Promise.all(
    batches(CARD_BATCH).map((batch) =>
      makeCards(
        client,
        { ...shared, chapterId: chapter.id, chapterTitle: chapter.title, sentences: batch, translations },
        budget.hooks,
      ),
    ),
  );
  console.log("Cards done");
  return pickImages(chapter, cards.flat());
}

/** One batch after another, since each sees the translation just before it. */
async function generateTranslations(): Promise<Translation[]> {
  const done: Translation[] = [];
  for (const batch of batches(TRANSLATE_BATCH)) {
    console.log(`Translations: ${batch[0]!.id} to ${batch.at(-1)!.id}`);
    const start = done.length;
    done.push(
      ...(await translateSentences(
        client,
        {
          ...shared,
          bookNotes: allNotes,
          sentences: batch,
          before: done.slice(-4).map((t) => ({ text: textOf.get(t.sentenceId)!, translation: t.text })),
          after: sentences.slice(start + batch.length, start + batch.length + 2).map((s) => s.text),
        },
        budget.hooks,
      )),
    );
  }
  return done;
}

const readJson = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(`${OUT}/${name}`, "utf8")) as T;
const writeJson = (name: string, value: unknown) =>
  writeFile(`${OUT}/${name}`, JSON.stringify(value, null, 2) + "\n");

await mkdir(`${OUT}/images`, { recursive: true });
try {
  await writeJson("chapter.json", chapter);
  for (const block of chapter.blocks) {
    if (block.type === "img") await writeFile(`${OUT}/images/${block.id}.jpg`, await readImage(block.src));
  }
  // Translations come first: the cards take their words and quotations from them.
  if (mode === "all" || mode === "translate") {
    await writeJson(`translations.${LANG}.json`, await generateTranslations());
  }
  if (mode === "all" || mode === "cards") {
    const translations = await readJson<Translation[]>(`translations.${LANG}.json`);
    await writeJson(`cards.${LANG}.json`, await generateCards(translations));
  }
  const page = reviewPage({
    book,
    chapter,
    cards: await readJson<Card[]>(`cards.${LANG}.json`),
    translations: await readJson<Translation[]>(`translations.${LANG}.json`),
    lang: LANG,
  });
  await writeFile(`${OUT}/review.${LANG}.html`, page);
  console.log(`\nWrote ${OUT}/review.${LANG}.html`);
} finally {
  console.log(`\n${budget.report()}`);
}
