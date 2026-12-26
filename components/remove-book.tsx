"use client";

import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { CloseIcon } from "./icons";

/** Asks first, because what was made for the book goes too. */
export function RemoveBook({ title, onRemove }: { title: string; onRemove: () => void }) {
  const { t } = uiText(useLanguage());
  return (
    <button
      type="button"
      aria-label={`${t.remove}: ${title}`}
      onClick={() => confirm(t.removeBook(title)) && onRemove()}
      className="-mr-3 flex size-tap shrink-0 items-center justify-center"
    >
      <CloseIcon />
    </button>
  );
}
