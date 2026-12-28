"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { goBack } from "@/lib/way-back";
import { BackIcon } from "./icons";

/** Stands in for a cover or a button. */
export const Bone = ({ className }: { className: string }) => <span aria-hidden className={`bone block ${className}`} />;

const WIDTHS = ["100%", "93%", "97%", "89%"];

/** Stands in for lines of text, each as tall as a real one in the same text size. */
export const Lines = ({ count = 1, last = "60%", className = "" }: { count?: number; last?: string; className?: string }) => (
  <span aria-hidden className={`block ${className}`}>
    {Array.from({ length: count }, (_, i) => (
      <span key={i} className="bone-line" style={{ width: i === count - 1 ? last : WIDTHS[i % WIDTHS.length] }} />
    ))}
  </span>
);

/** Only for screen readers. The shapes say the same to everyone else. */
const Opening = () => (
  <p role="status" className="sr-only">
    {uiText(useLanguage()).t.opening}
  </p>
);

/** The arrow at the top of a page, back to the library. */
export function Back() {
  const { lang: ui, t } = uiText(useLanguage());
  return (
    <Link href="/" onClick={goBack} lang={ui} aria-label={t.toLibrary} className="press flex size-tap shrink-0 items-center justify-center">
      <BackIcon />
    </Link>
  );
}

/** A book's chapters, while the book opens. */
export function ListSkeleton() {
  return (
    <main data-loading lang={uiText(useLanguage()).lang} className="mx-auto max-w-2xl">
      <Opening />
      <header className="pl-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <Back />
      </header>
      <div className="late px-gutter pt-4">
        <Lines last="70%" className="font-reading text-headline" />
        <Lines last="40%" className="mt-1.5" />
        <Lines last="25%" className="mt-8 text-section" />
        <div className="mt-3 divide-y divide-rule border-y border-rule">
          {["60%", "45%", "70%", "50%", "65%", "40%"].map((width) => (
            <div key={width} className="flex min-h-14 flex-col justify-center py-3">
              <Lines last="22%" className="text-label" />
              <Lines last={width} />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

/** The shape of one card. The colored part can have something above the headline, and something below it. */
export function CardShape({ color, header, children }: { color: string; header?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100svh-4.75rem)] flex-col md:grid md:grid-cols-2">
      <div className={`flex flex-1 flex-col ${color}`}>
        {header}
        <div className="my-auto px-gutter py-5 md:px-12">
          <Lines count={3} last="55%" className="late font-reading text-display" />
          {children}
        </div>
      </div>
      <div className="late flex flex-col bg-white px-gutter py-6 md:justify-center md:px-12">
        <Lines count={3} className="max-w-lg text-card" />
        <div className="mt-6 flex max-w-lg gap-2.5">
          <Bone className="h-tap flex-1 rounded-control" />
          <Bone className="h-tap w-27 rounded-control" />
        </div>
      </div>
    </div>
  );
}

/** A chapter's cards, while the chapter opens. */
export function CardsSkeleton({ color }: { color: string }) {
  return (
    <main data-loading lang={uiText(useLanguage()).lang}>
      <Opening />
      <CardShape
        color={color}
        header={
          <header className="flex items-start pr-gutter pl-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
            <Back />
            <div className="late flex-1 pt-2.5">
              <Lines last="55%" className="text-title" />
              <Lines last="40%" className="text-label" />
            </div>
          </header>
        }
      />
    </main>
  );
}

/** A paragraph, first in the reader's language and then in the author's. */
export const ParagraphShape = () => (
  <div>
    <Lines count={4} className="font-reading text-passage" />
    <Lines count={3} last="45%" className="mt-3 text-original" />
  </div>
);

/** The text of a passage, while it opens. */
export function TextSkeleton() {
  return (
    <main data-loading lang={uiText(useLanguage()).lang} className="mx-auto max-w-2xl">
      <Opening />
      <header className="px-gutter pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className="-ml-3.5 flex items-center">
          <Back />
          <Lines last="60%" className="late flex-1 pt-1 text-title" />
        </div>
        <div className="flex h-12 items-center border-b-[1.5px] border-rule">
          <Lines last="55%" className="late flex-1" />
        </div>
      </header>
      <div className="late flex flex-col gap-8 px-gutter pt-5 pb-12">
        <ParagraphShape />
        <ParagraphShape />
      </div>
    </main>
  );
}

/** The library's own part of the page, while the reader's books are read. */
export const LibrarySkeleton = () => (
  <div aria-hidden className="late flex max-w-md flex-col">
    <div className="flex items-center gap-4">
      <Bone className="h-28 w-21 shrink-0" />
      <div className="flex-1">
        <Lines last="70%" className="font-reading text-subhead" />
        <Lines last="45%" className="mt-1" />
      </div>
    </div>
    <Bone className="mt-5 h-tap rounded-control" />
    <Lines last="30%" className="mt-10 text-section" />
    {["55%", "40%"].map((width) => (
      <div key={width} className="flex items-center gap-4 py-4">
        <Bone className="h-16 w-12 shrink-0" />
        <div className="flex-1">
          <Lines last={width} />
          <Lines last="35%" className="text-label" />
        </div>
      </div>
    ))}
  </div>
);
