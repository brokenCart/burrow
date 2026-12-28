"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { deleteWord, listWords, saveWord, type SavedWord } from "@/lib/db";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { useTitle } from "@/lib/use-title";
import { goBack } from "@/lib/way-back";
import { LinkButton, OutlineButton } from "./button";
import { BackIcon, CloseIcon, NextIcon } from "./icons";
import { Bone, Lines } from "./skeleton";
import { UndoBar } from "./undo-bar";

const keyOf = ({ bookId, lang, wordLang, word }: SavedWord) => `${bookId} ${lang} ${wordLang} ${word}`;

/**
 * Back to where a word was read. The address of a card opens in the reader's language now. If the
 * word was read in another one, this leads to the text behind the card, which can be opened in that language.
 */
function addressOf({ href, lang }: SavedWord, now: LanguageCode) {
  const [feed, card] = href.split("#");
  return lang === now || href.includes("?in=") || !card ? href : `${feed}/${card}?in=${lang}`;
}

/** The way from the library to the reader's words. Shows nothing until there are some. */
export function MyWords({ ui, removed }: { ui: LanguageCode; /** How many books have been removed. */ removed: number }) {
  const { t } = uiText(ui);
  const [count, setCount] = useState(0);
  useEffect(() => {
    // Without storage nothing could have been kept, so there is nothing to report.
    listWords().then((words) => setCount(words.length), () => {});
  }, [removed]);
  if (count === 0) return null;
  return (
    <section className="max-w-md">
      <h2>
        <Link href="/words" className="press -mr-3 -ml-3 flex min-h-tap items-center gap-2 pr-2 pl-3">
          <span className="flex-1 text-section font-semibold">{t.myWords}</span>
          <span className="text-muted tabular-nums">{count}</span>
          <NextIcon />
        </Link>
      </h2>
    </section>
  );
}

/** Every word the reader has looked up, newest first. The meanings can be hidden, to test oneself. */
export function WordList() {
  const reader = useLanguage();
  const { lang: ui, t } = uiText(reader);
  /** Undefined until this device's storage has been read. */
  const [words, setWords] = useState<SavedWord[]>();
  const [hidden, setHidden] = useState(false);
  /** The ones shown again one at a time. */
  const [shown, setShown] = useState<string[]>([]);
  const [removed, setRemoved] = useState<SavedWord>();
  useTitle(t.myWords);

  useEffect(() => {
    listWords().then(setWords, () => setWords([]));
  }, []);

  async function remove(word: SavedWord) {
    await deleteWord(word);
    setWords(await listWords());
    setRemoved(word);
  }

  async function undo(word: SavedWord) {
    setRemoved(undefined);
    await saveWord(word, word.savedAt);
    setWords(await listWords());
  }

  return (
    <main lang={ui} className="mx-auto max-w-2xl pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
      <header className="flex items-center gap-2 pr-gutter pl-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <Link href="/" onClick={goBack} aria-label={t.toLibrary} className="press flex size-tap shrink-0 items-center justify-center">
          <BackIcon />
        </Link>
      </header>
      <div className="px-gutter pt-4">
        <h1 className="font-reading text-headline font-medium text-balance">{t.myWords}</h1>
        {!words && (
          <div className="late">
            <p role="status" className="sr-only">
              {t.opening}
            </p>
            <Bone className="mt-4 h-tap w-40 rounded-control" />
            <div className="mt-5 divide-y divide-rule border-t border-rule">
              {["35%", "25%", "40%"].map((width) => (
                <div key={width} className="py-4">
                  <Lines last={width} className="font-reading text-word" />
                  <Lines last="75%" className="text-meaning" />
                  <Lines last="85%" className="mt-2 font-reading text-original" />
                </div>
              ))}
            </div>
          </div>
        )}
        {words?.length === 0 && (
          <>
            <p className="mt-2 mb-5 max-w-prose">{t.noWords}</p>
            <LinkButton href="/">{t.toLibrary}</LinkButton>
          </>
        )}
        {!!words?.length && (
          <>
            <OutlineButton
              aria-pressed={hidden}
              onClick={() => {
                setHidden(!hidden);
                setShown([]);
              }}
              className="mt-4 aria-pressed:bg-ink aria-pressed:text-white aria-pressed:enabled:hover:bg-ink/85 aria-pressed:enabled:active:bg-ink/75"
            >
              {t.hideMeanings}
            </OutlineButton>
            <ul className="mt-5 divide-y divide-rule border-t border-rule">
              {words.map((item) => {
                const key = keyOf(item);
                const { word, wordLang, lang, matchLang, meaning } = item;
                return (
                  <li key={key} className="flex items-start py-4">
                    <div className="min-w-0 flex-1">
                      <h2 lang={wordLang} className="font-reading text-word font-medium wrap-break-word">
                        {word}
                      </h2>
                      {hidden && !shown.includes(key) ? (
                        <OutlineButton
                          aria-label={`${t.showMeaning}: ${word}`}
                          onClick={() => setShown([...shown, key])}
                          className="my-2"
                        >
                          {t.showMeaning}
                        </OutlineButton>
                      ) : (
                        <p role={hidden ? "status" : undefined} className="text-meaning">
                          {meaning.match && matchLang !== wordLang && (
                            <>
                              <span lang={matchLang} className="mr-1.5 font-semibold">
                                {meaning.match}
                              </span>{" "}
                            </>
                          )}
                          <span lang={lang}>{meaning.text}</span>
                        </p>
                      )}
                      {/* Back to where it was read. */}
                      <Link
                        href={addressOf(item, reader)}
                        lang={wordLang}
                        className="mt-1 -mb-1 flex min-h-tap items-center font-reading text-original text-muted hover:text-ink"
                      >
                        <span className="line-clamp-2">{item.sentence}</span>
                      </Link>
                    </div>
                    <button
                      type="button"
                      aria-label={`${t.remove}: ${word}`}
                      onClick={() => remove(item)}
                      className="press -mt-1 -mr-3 ml-1 flex size-tap shrink-0 items-center justify-center"
                    >
                      <CloseIcon />
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      <UndoBar removed={removed} ui={ui} onUndo={() => undo(removed!)} onGone={() => setRemoved(undefined)} />
    </main>
  );
}
