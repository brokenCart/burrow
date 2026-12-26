"use client";

import { useEffect } from "react";
import { Opening } from "./message";

/**
 * Leads from the old page of one card to the same place in the chapter. Passages that
 * were saved back then still have such an address. A card is named after its first sentence.
 */
export function ToReading({ feed, cardId }: { feed: string; cardId: string }) {
  useEffect(() => {
    location.replace(`${feed}/read${location.search}${location.hash || `#${cardId.replace(/-card$/, "")}`}`);
  }, [feed, cardId]);
  return <Opening />;
}
