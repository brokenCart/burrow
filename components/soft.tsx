"use client";

import { useEffect, useState } from "react";

/** Has to match the time in globals.css. */
const LEAVING_MS = 150;

/**
 * A name that can change to another language in front of the reader, when its translation
 * arrives. The old one fades out before the new one fades in. Give it another key to change it at once.
 */
export function Soft({
  as: Tag = "span",
  text,
  lang,
  className = "",
}: {
  as?: "span" | "p" | "h1" | "h2" | "h3";
  text: string;
  lang: string;
  className?: string;
}) {
  const [shown, setShown] = useState({ text, lang });
  const leaving = shown.text !== text || shown.lang !== lang;
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setShown({ text, lang }), LEAVING_MS);
    return () => clearTimeout(timer);
  }, [leaving, text, lang]);
  return (
    <Tag lang={shown.lang} data-leaving={leaving || undefined} className={`soft ${className}`}>
      {shown.text}
    </Tag>
  );
}
