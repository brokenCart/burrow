"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { deletePassage, listPassages, type SavedPassage } from "@/lib/db";
import { uiText } from "@/lib/ui-text";
import { CloseIcon } from "./icons";

/** Sentences the reader kept. Shows nothing until there are some. */
export function SavedPassages({ ui, removed }: { ui: LanguageCode; /** How many books have been removed. */ removed: number }) {
  const { t } = uiText(ui);
  const [items, setItems] = useState<SavedPassage[]>([]);

  useEffect(() => {
    // Without storage nothing could have been saved, so there is nothing to report.
    listPassages().then(setItems, () => {});
  }, [removed]);

  if (items.length === 0) return null;

  async function remove(item: SavedPassage) {
    await deletePassage(item);
    setItems(await listPassages());
  }

  return (
    <section className="max-w-md">
      <h2 className="text-title font-semibold">{t.savedPassages}</h2>
      <ul className="mt-1 divide-y divide-rule">
        {items.map((item) => (
          <li key={`${item.bookId} ${item.lang} ${item.sentenceIds.join(" ")}`} className="flex items-start">
            <Link href={item.href} className="min-w-0 flex-1 py-4">
              <span lang={item.lang} className="line-clamp-3 font-reading text-passage">
                {item.text}
              </span>
              {item.sourceLang !== item.lang && (
                <span lang={item.sourceLang} className="mt-1 line-clamp-2 font-original text-original text-muted">
                  {item.original}
                </span>
              )}
            </Link>
            <button
              type="button"
              aria-label={`${t.remove}: ${item.text.slice(0, 60)}`}
              onClick={() => remove(item)}
              className="mt-2 -mr-3 flex size-tap shrink-0 items-center justify-center"
            >
              <CloseIcon />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
