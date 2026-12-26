"use client";

import { useSyncExternalStore } from "react";
import { BookPage, LiveFeedPage, LivePassagePage } from "@/components/live-book";
import { Missing, Opening } from "@/components/message";
import { ToReading } from "@/components/to-reading";

const never = () => () => {};

/**
 * Stands in for any page that isn't kept when there is no connection. The address is
 * still the page's own. A book under /book is on this device.
 */
export default function OfflinePage() {
  const path = useSyncExternalStore(never, () => location.pathname, () => undefined);
  if (path === undefined) return <Opening />;
  const [, section, bookId, chapterId, cardId] = path.split("/").map(decodeURIComponent);
  // The old address of a passage in Alice: /alice/c1/c1-p7-s1-card.
  if (section === "alice" && chapterId && !cardId) return <ToReading feed={`/alice/${bookId}`} cardId={chapterId} />;
  if (section !== "book" || !bookId) return <Missing />;
  if (!chapterId) return <BookPage bookId={bookId} />;
  if (!cardId) return <LiveFeedPage bookId={bookId} chapterId={chapterId} />;
  if (cardId !== "read") return <ToReading feed={`/book/${bookId}/${chapterId}`} cardId={cardId} />;
  return <LivePassagePage bookId={bookId} chapterId={chapterId} />;
}
