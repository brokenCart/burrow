"use client";

import { useState } from "react";
import type { LanguageCode } from "./config/languages";
import { getMeaning, saveMeaning } from "./db";
import { ask, type Problem, problemOf } from "./live";
import type { TappedWord } from "./page-text";
import { type Meaning, wordKey } from "./words";

type State = Meaning | "loading" | Problem;

/** Finds the meaning of a word when it is first tapped, and keeps it. */
export function useLiveMeanings(
  book: { id: string; title: string; sourceLang: LanguageCode },
  /** The language that meanings are written in. */
  lang: LanguageCode,
  /** The sentence a word is in. A card has no original beside it, and the original may not be translated yet. */
  textOf: (word: TappedWord) => { original?: string; translation?: string },
) {
  // The page can stay open while the reader changes the language.
  const keyOf = ({ sentenceId, side, text }: TappedWord) => `${lang} ${sentenceId} ${side} ${wordKey(text)}`;
  const [found, setFound] = useState<Record<string, State>>({});

  async function load(word: TappedWord) {
    const key = keyOf(word);
    const known = found[key];
    if (known === "loading" || (known && "text" in known)) return;
    const set = (state: State) => setFound((all) => ({ ...all, [key]: state }));
    set("loading");

    const wordLang = word.side === "translation" ? lang : book.sourceLang;
    const place = [book.id, word.sentenceId, lang, `${wordLang}:${wordKey(word.text)}`] as const;
    const saved = await getMeaning(...place).catch(() => undefined);
    if (saved) return set(saved);
    try {
      const { meaning } = await ask<{ meaning: Meaning }>("define", {
        bookTitle: book.title.slice(0, 300),
        sourceLang: book.sourceLang,
        lang,
        wordLang,
        word: word.text,
        ...textOf(word),
      });
      set(meaning);
      await saveMeaning([...place], meaning).catch(() => {});
    } catch (error) {
      set(problemOf(error));
    }
  }

  return { find: (word: TappedWord) => found[keyOf(word)], load };
}
