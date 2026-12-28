import { useEffect, useRef } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { GUIDE_KEY } from "@/lib/config/site";
import { setStored, useReadingDays, useStored } from "@/lib/stored";
import { uiText } from "@/lib/ui-text";
import { useHasChosen } from "@/lib/use-language";
import { OutlineButton } from "./button";
import { BookIcon, SwipeIcon, TapIcon } from "./icons";
import { openSheet, Sheet } from "./sheet";

/** How to use Burrow, in three steps. It opens by itself once, for someone who hasn't read here yet. */
export function Guide({ ui, ready }: { ui: LanguageCode; ready: boolean }) {
  const { t } = uiText(ui);
  const sheet = useRef<HTMLDialogElement>(null);
  const seen = useStored(GUIDE_KEY) !== undefined;
  const days = useReadingDays();
  // The language question comes first.
  const chosen = useHasChosen();
  const isNew = chosen && days === 0 && !seen;

  useEffect(() => {
    if (ready && isNew) openSheet(sheet);
  }, [ready, isNew]);

  return (
    <>
      <button
        type="button"
        aria-label={t.guide.title}
        title={t.guide.title}
        onClick={() => openSheet(sheet)}
        className="press flex size-tap shrink-0 items-center justify-center pt-1 text-title font-semibold"
      >
        <span aria-hidden lang="en">
          ?
        </span>
      </button>
      <Sheet ref={sheet} title={t.guide.title} onClose={() => setStored(GUIDE_KEY, "seen")}>
        <ol className="mt-4 flex flex-col gap-4">
          <li className="flex gap-3">
            <SwipeIcon />
            <span>{t.guide.cards}</span>
          </li>
          <li className="flex gap-3">
            <BookIcon />
            <span>{t.guide.passage(t.readPassage)}</span>
          </li>
          <li className="flex gap-3">
            <TapIcon />
            <span>{t.guide.word}</span>
          </li>
        </ol>
        <OutlineButton onClick={() => sheet.current!.close()} className="mt-6 w-full">
          {t.guide.done}
        </OutlineButton>
      </Sheet>
    </>
  );
}
