"use client";

import { useEffect, useState } from "react";
import { getImage } from "@/lib/db";
import type { Book } from "@/lib/types";
import { Soft } from "./soft";

/** The first letter with its vowel signs, such as "कि", after any opening quotation mark. */
const firstLetter = (title: string) => {
  const start = title.slice(Math.max(0, title.search(/[\p{L}\p{N}]/u)));
  return [...new Intl.Segmenter().segment(start)][0]?.segment;
};

/** The book's cover, or the first letter of its title if it has none. */
export function BookCover({
  book: { id, cover },
  title,
  stage,
  className,
}: {
  book: Book;
  title: { text: string; lang: string };
  /** When this changes, the letter changes at once. */
  stage: string;
  className: string;
}) {
  /** Undefined while it loads, null if there is no picture. */
  const [url, setUrl] = useState<string | null | undefined>(cover ? undefined : null);
  useEffect(() => {
    if (!cover) return;
    let current: string | undefined;
    let gone = false;
    getImage(id, cover).then(
      (blob) => {
        if (!gone) setUrl(blob ? (current = URL.createObjectURL(blob)) : null);
      },
      () => setUrl(null),
    );
    return () => {
      gone = true;
      if (current) URL.revokeObjectURL(current);
    };
  }, [id, cover]);
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden bg-card-blue ${className}`}>
      {url === null && <Soft key={stage} text={firstLetter(title.text) ?? ""} lang={title.lang} className="font-reading font-medium" />}
      {/* A picture from this device's storage, which next/image can't resize. The title is beside it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" onError={() => setUrl(null)} className="arrive size-full object-cover" />}
    </span>
  );
}
