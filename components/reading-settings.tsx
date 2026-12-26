"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { setDark, setTextSize, useIsDark, useTextSize } from "@/lib/comfort";
import type { LanguageCode } from "@/lib/config/languages";
import { SIZES } from "@/lib/config/site";
import { uiText } from "@/lib/ui-text";

/** How text from books looks. Opens under the header it is in, so that every change shows at once. */
export function ReadingSettings({
  ui,
  sample,
  children,
  keepPlace = (change) => change(),
}: {
  ui: LanguageCode;
  /** A few words from a book, where none are on the screen to show what a change does. */
  sample?: ReactNode;
  /** More settings. */
  children?: ReactNode;
  /** Makes a change that moves the text, without the reader losing their place. */
  keepPlace?: (change: () => void) => void;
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
          className="page absolute inset-x-0 top-full flex flex-col gap-3 border-b-[1.5px] border-rule px-gutter pt-4 pb-5"
        >
          <div>
            <span aria-hidden>{t.textSize}</span>
            {/* Every size is there to be picked, each letter as big as it makes the text. */}
            <Choices label={t.textSize} className="mt-1">
              {SIZES.map((one) => (
                <Choice key={one} name="text-size" checked={size === one} onPick={() => keepPlace(() => setTextSize(one))} className="flex-1">
                  <span className="sr-only">{one}%</span>
                  <span aria-hidden lang="en" style={{ fontSize: `${one / 100}rem` }}>
                    A
                  </span>
                </Choice>
              ))}
            </Choices>
            {sample && (
              <p lang={ui} className="mt-3 text-card wrap-break-word">
                {sample}
              </p>
            )}
          </div>
          <Setting label={t.pageColor}>
            <Choices label={t.pageColor}>
              {[false, true].map((value) => (
                <Choice key={String(value)} name="theme" checked={dark === value} onPick={() => setDark(value)} className="min-w-16 px-3">
                  {value ? t.dark : t.light}
                </Choice>
              ))}
            </Choices>
          </Setting>
          {children}
        </div>
      )}
    </>
  );
}

export const Setting = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
    <span aria-hidden className="pt-1">
      {label}
    </span>
    <div className="flex items-center gap-1">{children}</div>
  </div>
);

const Choices = ({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) => (
  <div
    role="radiogroup"
    aria-label={label}
    className={`flex overflow-hidden rounded-control border-[1.5px] border-ink outline-offset-2 outline-handle has-focus-visible:outline-3 ${className}`}
  >
    {children}
  </div>
);

const Choice = ({
  name,
  checked,
  onPick,
  className,
  children,
}: {
  name: string;
  checked: boolean;
  onPick: () => void;
  className: string;
  children: ReactNode;
}) => (
  <label
    className={`relative flex min-h-tap cursor-pointer items-center justify-center pt-1 font-semibold not-first:border-l-[1.5px] not-first:border-ink has-checked:bg-ink has-checked:text-white ${className}`}
  >
    <input type="radio" name={name} checked={checked} onChange={onPick} className="absolute inset-0 cursor-pointer opacity-0" />
    {children}
  </label>
);
