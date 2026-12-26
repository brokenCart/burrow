"use client";

import { type KeyboardEvent, type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { type ListPlace, listPlace } from "@/lib/list-place";
import { useTapOutside } from "@/lib/use-tap-outside";
import { DownIcon, ReadyIcon } from "./icons";

export type Option<T> = {
  value: T;
  name: string;
  /** The language the name is in, if it isn't the page's. Shown in the device's own font for it. */
  lang?: string;
  /** What else can be typed to find it, for a keyboard without the name's letters. */
  typed?: string;
};

/** How long after a key the next one still adds to the same word. */
const TYPING_MS = 700;

/** A button that shows the current choice and opens a list of the others. */
export function Dropdown<T extends string | number>({
  label,
  value,
  options,
  onPick,
  className,
  children,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onPick: (value: T) => void;
  /** The look of the button. */
  className: string;
  /** What the button shows. */
  children: ReactNode;
}) {
  const [place, setPlace] = useState<ListPlace>();
  const open = place !== undefined;
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typing = useRef({ text: "", at: 0 });
  useTapOutside(open, () => setPlace(undefined), box);

  // Starts on the current choice. Only the list scrolls to it, never the page.
  useLayoutEffect(() => {
    if (!open) return;
    const chosen = list.current!.querySelector<HTMLElement>("[aria-selected=true]") ?? (list.current!.firstElementChild as HTMLElement);
    list.current!.scrollTop = chosen.offsetTop - (list.current!.clientHeight - chosen.offsetHeight) / 2;
    chosen.focus({ preventScroll: true });
  }, [open]);

  function show() {
    const rowHeight = button.current!.offsetHeight;
    setPlace(listPlace(button.current!.getBoundingClientRect(), { width: innerWidth, height: innerHeight }, options.length, rowHeight));
  }

  function close() {
    button.current!.focus({ preventScroll: true });
    setPlace(undefined);
  }

  function pick(next: T) {
    close();
    if (next !== value) onPick(next);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;
    if (!open) {
      if (key !== "ArrowDown" && key !== "ArrowUp") return;
      event.preventDefault();
      return show();
    }
    // The button is focused again first, so that Tab goes on from there.
    if (key === "Tab") return close();
    const rows = [...list.current!.children] as HTMLElement[];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const isTyping = event.timeStamp - typing.current.at < TYPING_MS && typing.current.text !== "";
    const chosen = options[at];
    if (key === "Escape") close();
    else if (key === "Enter" || (key === " " && !isTyping)) {
      // With no row in focus the key is for the button.
      if (!chosen) return;
      pick(chosen.value);
    }
    else if (key === "ArrowDown") rows[Math.min(at + 1, rows.length - 1)]!.focus();
    else if (key === "ArrowUp") rows[Math.max(at - 1, 0)]!.focus();
    else if (key === "Home") rows[0]!.focus();
    else if (key === "End") rows.at(-1)!.focus();
    else if (key.length === 1) {
      const text = (isTyping ? typing.current.text : "") + key.toLowerCase();
      typing.current = { text, at: event.timeStamp };
      rows[options.findIndex(({ name, typed }) => [name, typed].some((one) => one?.toLowerCase().startsWith(text)))]?.focus();
    } else return;
    // Handled, so an open panel around the list doesn't close as well.
    event.preventDefault();
  }

  return (
    <div ref={box} onKeyDown={onKeyDown} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : show())}
        className={`relative flex min-h-tap items-center ${className}`}
      >
        <span className="sr-only">{label}: </span>
        {children}
      </button>
      {place && (
        <ul
          ref={list}
          id={id}
          role="listbox"
          aria-label={label}
          style={{ maxHeight: place.maxHeight }}
          className={`page absolute z-10 box-content min-w-full overflow-y-auto overscroll-contain rounded-control border-[1.5px] border-ink select-none ${place.above ? "bottom-full mb-1.5" : "top-full mt-1.5"} ${place.alignRight ? "right-0" : "left-0"}`}
        >
          {options.map((option) => (
            <li
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              tabIndex={-1}
              lang={option.lang}
              onClick={() => pick(option.value)}
              className={`flex h-tap cursor-pointer items-center justify-between gap-6 px-3 whitespace-nowrap -outline-offset-4 outline-ink! hover:bg-ink/5 active:bg-ink/10 aria-selected:font-semibold ${option.lang ? "font-names" : "pt-1 [&>svg]:-mt-1"}`}
            >
              {option.name}
              {option.value === value && <ReadyIcon />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The arrow that marks a button as a dropdown. */
export const DropdownArrow = () => (
  <span aria-hidden className="-mt-1">
    <DownIcon />
  </span>
);
