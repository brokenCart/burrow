"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { setDark, setTextSize, sizeBeside, useIsDark, useTextSize } from "@/lib/comfort";
import type { LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";
import { OutlineButton } from "./button";
import { LanguagePicker } from "./language-picker";

/** How the text looks, and the language it is in. Opens under the header, so that every change shows at once. */
export function ReadingSettings({
  ui,
  lang,
  onLanguage,
  keepPlace,
}: {
  ui: LanguageCode;
  /** The language of the text. */
  lang: LanguageCode;
  onLanguage: (lang: LanguageCode) => void;
  /** Makes a change that moves the text, without the reader losing their place. */
  keepPlace: (change: () => void) => void;
}) {
  const { t } = uiText(ui);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const size = useTextSize();
  const dark = useIsDark();

  useEffect(() => {
    if (!open) return;
    const press = ({ target }: PointerEvent) => {
      if (!panel.current?.contains(target as Node) && !button.current?.contains(target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", press);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const resize = (label: string, look: string, next: number | undefined) => (
    <OutlineButton
      aria-label={label}
      // Not disabled at the last size, because that would drop the focus.
      aria-disabled={!next}
      onClick={() => next && keepPlace(() => setTextSize(next))}
      className="w-12 px-0 aria-disabled:border-muted aria-disabled:text-muted"
    >
      <span aria-hidden lang="en" className={look}>
        A
      </span>
    </OutlineButton>
  );

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={t.readingSettings}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="-mr-3 flex size-tap shrink-0 items-center justify-center pt-1 text-title font-semibold"
      >
        <span aria-hidden lang="en">
          Aa
        </span>
      </button>
      {open && (
        <div
          ref={panel}
          role="group"
          aria-label={t.readingSettings}
          className="absolute inset-x-0 top-full flex flex-col gap-3 border-b-[1.5px] border-rule bg-white px-gutter pt-4 pb-5"
        >
          <Setting label={t.textSize}>
            {resize(t.smallerText, "text-label", sizeBeside(size, -1))}
            <span aria-live="polite" className="w-12 pt-1 text-center tabular-nums">
              {size}%
            </span>
            {resize(t.largerText, "text-word", sizeBeside(size, 1))}
          </Setting>
          <Setting label={t.pageColor}>
            <div
              role="radiogroup"
              aria-label={t.pageColor}
              className="flex overflow-hidden rounded-control border-[1.5px] border-ink outline-offset-2 outline-handle has-focus-visible:outline-3"
            >
              {[false, true].map((value) => (
                <label
                  key={String(value)}
                  className="relative flex min-h-tap min-w-16 cursor-pointer items-center justify-center px-3 pt-1 font-semibold has-checked:bg-ink has-checked:text-white"
                >
                  <input
                    type="radio"
                    name="theme"
                    checked={dark === value}
                    onChange={() => setDark(value)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                  {value ? t.dark : t.light}
                </label>
              ))}
            </div>
          </Setting>
          <Setting label={t.language}>
            <LanguagePicker value={lang} ui={ui} onPick={onLanguage} />
          </Setting>
        </div>
      )}
    </>
  );
}

const Setting = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
    <span aria-hidden className="pt-1">
      {label}
    </span>
    <div className="flex items-center gap-1">{children}</div>
  </div>
);
