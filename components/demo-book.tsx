"use client";

import Link from "next/link";
import type { Picture } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";
import { placeKey, useStored } from "@/lib/stored";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { LinkButton } from "./button";
import { LeftOff, useLeftOff } from "./left-off";
import { LineArt } from "./line-art";

export type Demo = {
  id: string;
  href: string;
  cover: Picture;
  /** The languages it ships in. Any other is made live. */
  ready: LanguageCode[];
};

/** Alice, which anyone can read without a book of their own. `first` is for a reader who has none. */
export function DemoBook({ demo, first = false }: { demo: Demo; first?: boolean }) {
  const wanted = useLanguage();
  const { t } = uiText(wanted);
  const place = useStored(placeKey(demo.id));
  const href = place ?? demo.href;
  const before = useLeftOff(demo.id, first ? place : undefined, wanted);
  const row = (
    <>
      <span className="flex h-16 w-12 shrink-0 items-end justify-center bg-card-red p-1">
        <LineArt picture={demo.cover} alt="" className="size-full object-contain" />
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 font-semibold">{t.alice.title}</span>
        <span className="block truncate text-label text-muted">{t.alice.author}</span>
      </span>
    </>
  );
  return (
    <section className="flex max-w-md flex-col">
      <h2 className="text-section font-semibold">{t.demo}</h2>
      {first ? (
        <>
          <div className="flex items-center gap-4 py-4">{row}</div>
          <LeftOff cards={before} lang={wanted} />
          <LinkButton href={href} className={before?.length ? "mt-5" : ""}>{place ? t.resume : t.start}</LinkButton>
        </>
      ) : (
        <Link href={href} className="press -mx-3 mt-1 flex items-center gap-4 px-3 py-4">
          {row}
        </Link>
      )}
      {/* Always present, so that screen readers announce the message when it appears. */}
      <p className={`text-label text-muted empty:mt-0 ${first ? "mt-3" : ""}`} role="status">
        {!demo.ready.includes(wanted) && t.onlyIn(t.alice.title, wanted, demo.ready[0]!)}
      </p>
    </section>
  );
}
