import { useEffect, useRef } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { GUIDE_KEY } from "@/lib/config/site";
import { setStored, useReadingDays, useStored } from "@/lib/stored";
import { uiText } from "@/lib/ui-text";
import { useHasChosen } from "@/lib/use-language";
import { OutlineButton } from "./button";
import { BookIcon, SwipeIcon, TapIcon } from "./icons";

/** How to use Burrow, in three steps. It opens by itself once, for someone who hasn't read here yet. */
export function Guide({ ui, ready }: { ui: LanguageCode; ready: boolean }) {
  const { t } = uiText(ui);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const seen = useStored(GUIDE_KEY) !== undefined;
  const days = useReadingDays();
  // The language question comes first.
  const chosen = useHasChosen();
  const isNew = chosen && days === 0 && !seen;

  function open() {
    if (dialog.current!.open) return;
    dialog.current!.showModal();
    // Or a long guide would open at its end, where the button is.
    title.current!.focus();
  }

  useEffect(() => {
    if (ready && isNew) open();
  }, [ready, isNew]);

  return (
    <>
      <button
        type="button"
        aria-label={t.guide.title}
        title={t.guide.title}
        onClick={open}
        className="flex size-tap shrink-0 items-center justify-center pt-1 text-title font-semibold"
      >
        <span aria-hidden lang="en">
          ?
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="guide-title"
        onClose={() => setStored(GUIDE_KEY, "seen")}
        // Only the space around the sheet is the dialog itself.
        onClick={(event) => event.target === event.currentTarget && dialog.current!.close()}
        className="sheet panel fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none bg-ink text-body text-white"
      >
        <div className="mx-auto max-w-2xl px-gutter pt-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
          <h2 ref={title} id="guide-title" tabIndex={-1} className="text-title font-semibold outline-none">
            {t.guide.title}
          </h2>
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
          <OutlineButton onClick={() => dialog.current!.close()} className="mt-6 w-full">
            {t.guide.done}
          </OutlineButton>
        </div>
      </dialog>
    </>
  );
}
