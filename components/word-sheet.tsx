"use client";

import { useEffect, useRef } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import type { TappedWord } from "@/lib/page-text";
import { uiText } from "@/lib/ui-text";
import type { Problem } from "@/lib/live";
import type { Meaning } from "@/lib/words";
import { ProblemNote } from "./problem-note";

export type Lookup = Meaning | "loading" | "failed" | Problem | undefined;

/** The meaning of the tapped word, along the bottom of the screen. */
export function WordSheet({
  word,
  wordLang,
  matchLang,
  meaningLang,
  found,
  ui,
}: {
  word: TappedWord;
  wordLang: LanguageCode;
  matchLang: LanguageCode;
  meaningLang: LanguageCode;
  found: Lookup;
  ui: LanguageCode;
}) {
  const { t } = uiText(ui);
  const sheet = useRef<HTMLDivElement>(null);

  // Keep the tapped word in sight, above the sheet.
  useEffect(() => {
    const mark = document.querySelector("mark");
    if (!mark || !sheet.current) return;
    const covered = mark.getBoundingClientRect().bottom + 16 - sheet.current.getBoundingClientRect().top;
    if (covered > 0) window.scrollBy({ top: covered, behavior: "smooth" });
  }, [word, found]);

  const meaning = typeof found === "object" && "text" in found ? found : undefined;
  return (
    <div
      ref={sheet}
      role="status"
      className="sheet fixed inset-x-0 bottom-0 z-20 bg-ink text-white"
    >
      <div className="mx-auto min-h-34 max-w-2xl px-gutter pt-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <p lang={wordLang} className="font-reading text-word font-medium">
            {word.text}
          </p>
          {meaning?.match && matchLang !== wordLang && (
            <p lang={matchLang} className="text-label text-rule">
              {meaning.match}
            </p>
          )}
        </div>
        {meaning ? (
          <p lang={meaningLang} className="mt-1">
            {meaning.text}
          </p>
        ) : typeof found === "object" && "problem" in found ? (
          <div className="mt-1">
            <ProblemNote why={found} what="meaning" ui={ui} />
          </div>
        ) : (
          <p className="mt-1">
            {found === "loading" ? t.loadingMeaning : found === "failed" ? t.meaningFailed : t.noMeaning}
          </p>
        )}
      </div>
    </div>
  );
}
