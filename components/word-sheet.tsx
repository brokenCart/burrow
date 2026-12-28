"use client";

import { useEffect, useRef } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import type { TappedWord } from "@/lib/page-text";
import { uiText } from "@/lib/ui-text";
import type { Problem } from "@/lib/live";
import type { Meaning } from "@/lib/words";
import { OutlineButton } from "./button";
import { CloseIcon } from "./icons";
import { ProblemNote } from "./problem-note";
import { Lines } from "./skeleton";

export type Lookup = Meaning | "loading" | "failed" | Problem | undefined;

/** The meaning, if it has been found. */
export const meaningIn = (found: Lookup): Meaning | undefined =>
  typeof found === "object" && "text" in found ? found : undefined;

/** The meaning of the tapped word, along the bottom of the screen. */
export function WordSheet({
  word,
  wordLang,
  matchLang,
  meaningLang,
  found,
  ui,
  onRetry,
  onClose,
}: {
  word: TappedWord;
  wordLang: LanguageCode;
  matchLang: LanguageCode;
  meaningLang: LanguageCode;
  found: Lookup;
  ui: LanguageCode;
  onRetry: () => void;
  onClose: () => void;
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

  const meaning = meaningIn(found);
  return (
    <div
      ref={sheet}
      role="status"
      className="sheet panel fixed inset-x-0 bottom-0 z-20 bg-ink text-white"
    >
      <div className="mx-auto min-h-34 max-w-2xl px-gutter pt-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4">
          <p lang={wordLang} className="min-w-0 font-reading text-word font-medium wrap-break-word">
            {word.text}
          </p>
          {meaning?.match && matchLang !== wordLang && (
            <p lang={matchLang} className="text-match text-rule">
              {meaning.match}
            </p>
          )}
          </div>
          <SheetClose label={t.close} onClick={onClose} />
        </div>
        {meaning ? (
          <p lang={meaningLang} className="arrive mt-1 text-meaning">
            {meaning.text}
          </p>
        ) : typeof found === "object" && "problem" in found ? (
          <div className="mt-1">
            <ProblemNote why={found} what="meaning" ui={ui} onRetry={onRetry} />
          </div>
        ) : found === "loading" ? (
          <div className="late mt-1">
            <p className="sr-only">{t.loadingMeaning}</p>
            <Lines count={2} className="text-meaning" />
          </div>
        ) : (
          <p className="mt-1">
            {found === "failed" ? t.meaningFailed : t.noMeaning}
          </p>
        )}
        {found === "failed" && (
          <OutlineButton onClick={onRetry} className="mt-3">
            {t.tryAgain}
          </OutlineButton>
        )}
      </div>
    </div>
  );
}

/** Closes a sheet. It sits level with the first line of the sheet's text. */
export const SheetClose = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="press -mt-1.5 -mr-3 flex size-tap shrink-0 items-center justify-center focus-visible:outline-white"
  >
    <CloseIcon />
  </button>
);
