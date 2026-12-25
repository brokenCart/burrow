"use client";

import type { CSSProperties } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";

export type Done = "saved" | "saveFailed" | "copied" | "copyFailed" | undefined;

/** What can be done with the selected text. */
export function SelectionBar({
  ui,
  style,
  done,
  onSave,
  onCopy,
}: {
  ui: LanguageCode;
  style: CSSProperties;
  done: Done;
  onSave: () => void;
  onCopy: () => void;
}) {
  const { t } = uiText(ui);
  const save = done === "saved" ? t.savedNow : done === "saveFailed" ? t.saveFailed : t.save;
  const copy = done === "copied" ? t.copiedNow : done === "copyFailed" ? t.copyFailed : t.copy;
  const button =
    "min-h-tap px-3.5 pt-1 text-label font-semibold not-first:border-l not-first:border-muted enabled:hover:bg-white/15 disabled:text-rule/60";
  return (
    <div
      role="toolbar"
      aria-label={t.selection}
      style={style}
      // Pressing a button must not drop the selection it is about.
      onPointerDown={(event) => event.preventDefault()}
      className="absolute z-5 flex overflow-hidden rounded-control bg-ink whitespace-nowrap text-white select-none [&_:focus-visible]:-outline-offset-4 [&_:focus-visible]:outline-white"
    >
      {/* Nothing is prepared for a free choice of text. Milestone 5 makes it live. */}
      <button type="button" disabled className={button}>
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
