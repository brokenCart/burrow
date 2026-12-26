"use client";

import type { LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";
import { SPEEDS, type useChapterPlayer } from "@/lib/use-chapter-player";
import { OutlineButton } from "./button";
import { DownIcon, PauseIcon, PlayIcon, SkipIcon } from "./icons";
import { ProblemNote } from "./problem-note";
import { SheetClose } from "./word-sheet";

/** Along the bottom of the screen while a chapter is read aloud, or when it can't be. */
export function ChapterBar({
  chapter: { player, playing, failed, sentenceId, speed, setSpeed },
  ui,
}: {
  chapter: ReturnType<typeof useChapterPlayer>;
  ui: LanguageCode;
}) {
  const { t } = uiText(ui);
  if (!playing && !failed) return null;
  const again = () => player.start(sentenceId!);
  return (
    <div className="sheet panel fixed inset-x-0 bottom-0 z-20 bg-ink text-white">
      <div className="mx-auto max-w-2xl px-gutter pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] [&_:focus-visible]:outline-white">
        <div role="status">
          {playing?.loading && <p className="pb-3 text-label">{t.preparingAudio}</p>}
          {failed && (
            <div className="flex items-start justify-between gap-4 pb-2">
              {failed === "playback" ? (
                <div className="flex flex-col items-start gap-3">
                  <p>{t.audioFailed}</p>
                  <OutlineButton onClick={again}>{t.tryAgain}</OutlineButton>
                </div>
              ) : (
                <ProblemNote why={failed} what="audio" ui={ui} onRetry={again} />
              )}
              <SheetClose label={t.close} onClick={() => player.stop()} />
            </div>
          )}
        </div>
        {playing && (
          <div className="flex items-center justify-between">
            <label className="relative -ml-2 flex h-tap min-w-16 items-center gap-1 rounded-control px-2 pt-1 text-label font-semibold tabular-nums outline-white has-focus-visible:outline-3">
              <span aria-hidden>{speed}×</span>
              <span aria-hidden className="-mt-1">
                <DownIcon />
              </span>
              <select
                aria-label={t.speed}
                value={speed}
                onChange={(event) => setSpeed(Number(event.target.value))}
                className="absolute inset-0 w-full cursor-pointer appearance-none bg-white text-ink opacity-0"
              >
                {SPEEDS.map((one) => (
                  <option key={one} value={one}>
                    {one}×
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={t.previousSentence}
                onClick={() => player.skip(-1)}
                className="flex size-tap items-center justify-center"
              >
                <span className="rotate-180">
                  <SkipIcon />
                </span>
              </button>
              <OutlineButton aria-label={playing.paused ? t.listen : t.pause} onClick={() => player.toggle()} className="w-16 pt-0 [&>svg]:mt-0">
                {playing.paused ? <PlayIcon /> : <PauseIcon />}
              </OutlineButton>
              <button
                type="button"
                aria-label={t.nextSentence}
                onClick={() => player.skip(1)}
                className="flex size-tap items-center justify-center"
              >
                <SkipIcon />
              </button>
            </div>
            <div className="flex min-w-16 justify-end pt-1.5">
              <SheetClose label={t.close} onClick={() => player.stop()} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
