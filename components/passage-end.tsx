import Link from "next/link";
import type { ReactNode } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";
import { LinkButton } from "./button";

/** What comes after one card's text: the next card's, and a way to the whole chapter. */
export function PassageEnd({
  ui,
  next,
  whole,
  children,
}: {
  ui: LanguageCode;
  /** The address of the next card's text. Missing on the last card. */
  next?: string;
  /** The address of the whole chapter. */
  whole: string;
  /** Shown when there is no next card. */
  children: ReactNode;
}) {
  const { t } = uiText(ui);
  return (
    <div className="flex flex-col gap-3">
      {next ? (
        <LinkButton href={next} replace className="w-full">
          {t.nextPassage}
        </LinkButton>
      ) : (
        children
      )}
      <Link href={whole} replace className="flex min-h-tap items-center self-center font-semibold underline underline-offset-4">
        {t.wholeChapter}
      </Link>
    </div>
  );
}
