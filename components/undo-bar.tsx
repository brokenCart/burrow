import { useEffect, useEffectEvent, useRef } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";
import { OutlineButton } from "./button";

/** How long there is to change one's mind. It stays longer while it is pointed at or has the focus. */
const STAY_MS = 8000;

/** Along the bottom of the screen after something small was removed, with a way to get it back. */
export function UndoBar({ removed, ui, onUndo, onGone }: { /** Nothing is shown without it. */ removed: object | undefined; ui: LanguageCode; onUndo: () => void; onGone: () => void }) {
  const { t } = uiText(ui);
  const bar = useRef<HTMLDivElement>(null);
  const leave = useEffectEvent(() => {
    if (!bar.current?.matches(":hover, :focus-within")) onGone();
  });
  useEffect(() => {
    if (!removed) return;
    const timer = setInterval(() => leave(), STAY_MS);
    return () => clearInterval(timer);
  }, [removed]);

  return (
    // Always present, so that screen readers announce the message when it appears.
    <div role="status">
      {removed && (
        <div ref={bar} className="sheet panel fixed inset-x-0 bottom-0 z-20 bg-ink text-white">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-gutter pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
            <p>{t.removed}</p>
            <OutlineButton onClick={onUndo}>{t.undo}</OutlineButton>
          </div>
        </div>
      )}
    </div>
  );
}
