"use client";

import { useLayoutEffect, useRef } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";

export type Done = "saved" | "saveFailed" | "copied" | "copyFailed" | undefined;

const GUTTER = 24;

/** What can be done with the selected text. */
export function SelectionBar({
  ui,
  at,
  done,
  onListen,
  onSave,
  onCopy,
}: {
  ui: LanguageCode;
  /** The middle of the bar, if it fits there, and its top. */
  at: { middle: number; top: number };
  done: Done;
  onListen: () => void;
  onSave: () => void;
  onCopy: () => void;
}) {
  const { t } = uiText(ui);
  const bar = useRef<HTMLDivElement>(null);

  // Labels differ in length by language, so the bar is measured to keep it on the page.
  useLayoutEffect(() => {
    const { offsetWidth, offsetParent, style } = bar.current!;
    const room = offsetParent!.clientWidth - GUTTER - offsetWidth;
    style.left = `${Math.max(GUTTER, Math.min(at.middle - offsetWidth / 2, room))}px`;
  });

  const save = done === "saved" ? t.savedNow : done === "saveFailed" ? t.saveFailed : t.save;
  const copy = done === "copied" ? t.copiedNow : done === "copyFailed" ? t.copyFailed : t.copy;
  const button =
    "min-h-tap px-3.5 pt-1 text-label font-semibold not-first:border-l not-first:border-muted enabled:hover:bg-white/15";
  return (
    <div
      ref={bar}
      role="toolbar"
      aria-label={t.selection}
      data-selection-controls
      style={{ top: at.top }}
      // Pressing a button must not drop the selection it is about.
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
      className="panel absolute z-5 flex overflow-hidden rounded-control bg-ink whitespace-nowrap text-white select-none [&_:focus-visible]:-outline-offset-4 [&_:focus-visible]:outline-white"
    >
      <button type="button" onClick={onListen} className={button}>
        {t.listen}
      </button>
      <button type="button" onClick={onSave} className={button}>
        <span aria-live="polite">{save}</span>
      </button>
      <button type="button" onClick={onCopy} className={button}>
        <span aria-live="polite">{copy}</span>
      </button>
    </div>
  );
}
