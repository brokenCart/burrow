"use client";

import type { LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";
import type { usePlayer } from "@/lib/use-player";
import { OutlineButton } from "./button";
import { PauseIcon, PlayIcon } from "./icons";
import { ProblemNote } from "./problem-note";
import { SheetClose } from "./word-sheet";

/** Along the bottom of the screen while the selected text is read aloud, or when it can't be. */
export function ListenSheet({
  player: { current, failed, togglePause },
  tooLong,
  ui,
  onClose,
}: {
  player: Pick<ReturnType<typeof usePlayer>, "current" | "failed" | "togglePause">;
  tooLong: boolean;
  ui: LanguageCode;
  /** Stops, or puts away a message about what went wrong. */
  onClose: () => void;
}) {
  const { t } = uiText(ui);
  if (!current && !failed && !tooLong) return null;
  return (
    <div role="status" className="sheet panel fixed inset-x-0 bottom-0 z-20 bg-ink text-white">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-gutter pt-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        {current ? (
          <>
            <p>{current.loading ? t.preparingAudio : !current.paused && t.playingText}</p>
            <OutlineButton onClick={togglePause} className="ml-auto shrink-0">
              {current.paused ? <PlayIcon /> : <PauseIcon />}
              {current.paused ? t.listen : t.pause}
            </OutlineButton>
          </>
        ) : tooLong ? (
          <p>{t.tooLong}</p>
        ) : failed!.problem === "playback" ? (
          <p>{t.audioFailed}</p>
        ) : (
          <ProblemNote why={failed!.problem} what="audio" ui={ui} />
        )}
        <SheetClose label={t.close} onClick={onClose} />
      </div>
    </div>
  );
}
