"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { deletePassage, listPassages, savePassage, type SavedPassage } from "@/lib/db";
import { uiText } from "@/lib/ui-text";
import { CloseIcon } from "./icons";
import { UndoBar } from "./undo-bar";

/** Earlier versions kept no text for a passage that is already in the reader's language. */
const textOf = ({ text, original }: SavedPassage) => text || original;

/** Sentences the reader kept. Shows nothing until there are some. */
export function SavedPassages({ ui, removed }: { ui: LanguageCode; /** How many books have been removed. */ removed: number }) {
  const { t } = uiText(ui);
  const [items, setItems] = useState<SavedPassage[]>([]);
  const [last, setLast] = useState<SavedPassage>();

  useEffect(() => {
    // Without storage nothing could have been saved, so there is nothing to report.
    listPassages().then(setItems, () => {});
  }, [removed]);

  async function remove(item: SavedPassage) {
    await deletePassage(item);
    setItems(await listPassages());
    setLast(item);
  }

  async function undo(item: SavedPassage) {
    setLast(undefined);
    await savePassage(item, item.savedAt);
    setItems(await listPassages());
  }

  const bar = <UndoBar removed={last} ui={ui} onUndo={() => undo(last!)} onGone={() => setLast(undefined)} />;
  if (items.length === 0) return last ? bar : null;

  return (
    <section className="max-w-md">
      <h2 className="text-section font-semibold">{t.savedPassages}</h2>
      <ul className="mt-1 divide-y divide-rule">
        {items.map((item) => (
          <li key={`${item.bookId} ${item.lang} ${item.sentenceIds.join(" ")}`} className="flex items-start">
            <Link href={item.href} className="press -ml-3 min-w-0 flex-1 py-4 pl-3">
              <span lang={item.lang} className="line-clamp-3 font-reading text-passage">
                {textOf(item)}
              </span>
              {item.sourceLang !== item.lang && (
                <span lang={item.sourceLang} className="mt-1 line-clamp-2 font-original text-original text-muted">
                  {item.original}
                </span>
              )}
            </Link>
            <button
              type="button"
              aria-label={`${t.remove}: ${textOf(item).slice(0, 60)}`}
              onClick={() => remove(item)}
              className="press mt-2 -mr-3 flex size-tap shrink-0 items-center justify-center"
            >
              <CloseIcon />
            </button>
          </li>
        ))}
      </ul>
      {bar}
    </section>
  );
}
