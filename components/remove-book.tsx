"use client";

import { useRef } from "react";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { OutlineButton } from "./button";
import { CloseIcon } from "./icons";
import { openSheet, Sheet } from "./sheet";

/** Asks first, because what was made for the book goes too. */
export function RemoveBook({ title, onRemove }: { title: string; onRemove: () => void }) {
  const { t } = uiText(useLanguage());
  const question = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        aria-label={`${t.remove}: ${title}`}
        onClick={() => openSheet(question)}
        className="press -mr-3 flex size-tap shrink-0 items-center justify-center"
      >
        <CloseIcon />
      </button>
      <Sheet ref={question} title={t.removeBook(title)}>
        <div className="mt-5 flex gap-2.5">
          <OutlineButton onClick={() => question.current!.close()} className="flex-1">
            {t.cancel}
          </OutlineButton>
          <button
            type="button"
            onClick={() => {
              question.current!.close();
              onRemove();
            }}
            className="press inline-flex min-h-tap flex-1 items-center justify-center border-[1.5px] border-white px-4 pt-1 text-center font-semibold"
          >
            {t.remove}
          </button>
        </div>
      </Sheet>
    </>
  );
}
