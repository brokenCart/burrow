"use client";

import { useEffect, useState } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { AWAY_MS, storySoFar } from "@/lib/left-off";
import { lastReadAt } from "@/lib/stored";
import type { Card } from "@/lib/types";
import { uiText } from "@/lib/ui-text";

/** The button to go on waits for this, so that it doesn't move under a finger. It never waits longer. */
const LONGEST_MS = 1500;
const NONE: Card[] = [];

/** The cards before the reader's place, if they have been away for a while. Undefined while they are read. */
export function useLeftOff(bookId: string, place: string | undefined, lang: LanguageCode): Card[] | undefined {
  const [now] = useState(() => Date.now());
  const key = `${place} ${lang}`;
  const [found, setFound] = useState<{ key: string; cards: Card[] }>();
  const readAt = lastReadAt(bookId);
  // Books opened before the time was kept have a place, but no time.
  const away = !!place && readAt > 0 && now - readAt > AWAY_MS;
  useEffect(() => {
    if (!away) return;
    let current = true;
    const show = (cards: Card[]) => {
      if (current) setFound({ key, cards });
      current = false;
    };
    const timer = setTimeout(() => show(NONE), LONGEST_MS);
    // Without them the reader can still go on.
    storySoFar(bookId, place, lang).then(show, () => show(NONE));
    return () => {
      clearTimeout(timer);
      current = false;
    };
  }, [away, bookId, place, lang, key]);
  if (!away) return NONE;
  return found?.key === key ? found.cards : undefined;
}

/** Reminds a reader who comes back after a while what was going on. */
export function LeftOff({ cards, lang }: { cards: Card[] | undefined; lang: LanguageCode }) {
  if (!cards?.length) return null;
  const { lang: uiLang, t } = uiText(lang);
  return (
    <div lang={uiLang} className="mt-5">
      <h3 className="font-semibold">{t.leftOff}</h3>
      <ol className="mt-2 flex flex-col gap-2 border-l-[3px] border-card-red pl-4">
        {cards.map(({ id, body }) => (
          <li key={id} lang={lang}>{body}</li>
        ))}
      </ol>
    </div>
  );
}
