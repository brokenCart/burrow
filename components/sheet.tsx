import { type ReactNode, type RefObject, useId } from "react";
import { SheetClose } from "./word-sheet";

/** Opens a sheet. Its title gets the focus, or a long one would open at its first button, further down. */
export function openSheet(sheet: RefObject<HTMLDialogElement | null>) {
  if (sheet.current!.open) return;
  sheet.current!.showModal();
  sheet.current!.querySelector("h2")!.focus();
}

/** Comes up from the bottom, over the page. A tap beside it, or Escape, closes it. */
export function Sheet({
  ref,
  title,
  close,
  onClose,
  children,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  title: string;
  /** What the X is called. Left out where a button closes the sheet. */
  close?: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      // Only the space around the sheet is the dialog itself.
      onClick={(event) => event.target === event.currentTarget && ref.current!.close()}
      className="sheet panel fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none bg-ink text-body font-normal text-white"
    >
      <div className="mx-auto max-w-2xl px-gutter pt-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
        <div className="flex items-start justify-between gap-2">
          <h2 id={id} tabIndex={-1} className="min-w-0 text-title font-semibold text-pretty wrap-break-word outline-none">
            {title}
          </h2>
          {close && <SheetClose label={close} onClick={() => ref.current!.close()} />}
        </div>
        {children}
      </div>
    </dialog>
  );
}
