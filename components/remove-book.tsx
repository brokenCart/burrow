"use client";

import { useRef } from "react";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { ConfirmModal } from "./confirm-modal";
import { CloseIcon } from "./icons";

/** Asks first, because what was made for the book goes too. */
export function RemoveBook({ title, onRemove }: { title: string; onRemove: () => void }) {
  const { lang: ui, t } = uiText(useLanguage());
  const modal = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        aria-label={`${t.remove}: ${title}`}
        onClick={() => modal.current!.showModal()}
        className="press -mr-3 flex size-tap shrink-0 items-center justify-center"
      >
        <CloseIcon />
      </button>
      <ConfirmModal
        ref={modal}
        ui={ui}
        question={t.removeBook(title)}
        note={t.removeBookNote}
        action={t.remove}
        onConfirm={onRemove}
      />
    </>
  );
}
