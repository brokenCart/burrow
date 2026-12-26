"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { ISSUES } from "@/lib/config/site";
import { uiText } from "@/lib/ui-text";
import { Back } from "./skeleton";

/** The privacy policy and the terms. Only in English, so that every reader has the same words to go by. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main lang="en" className="mx-auto max-w-2xl pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
      <header className="pl-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <Back />
      </header>
      <article className="px-gutter pt-4 [&_a]:underline [&_a]:underline-offset-4 [&_li]:mt-2 [&_section>p]:mt-2 [&_ul]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="font-reading text-headline font-medium text-balance">{title}</h1>
        <p className="mt-1.5 text-label text-muted">Last changed on {updated}</p>
        {children}
      </article>
    </main>
  );
}

export const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-8">
    <h2 className="text-title font-semibold">{title}</h2>
    {children}
  </section>
);

export const Contact = () => (
  <p>
    Write in <a href={ISSUES}>Burrow’s issues on GitHub</a>. Anyone can read them, so leave out anything private.
  </p>
);

/** Beside every place where a reader can sign in, and at the end of the library. */
export function LegalLinks({ ui }: { ui: LanguageCode }) {
  const { t } = uiText(ui);
  return (
    <p className="flex flex-wrap gap-x-5 text-label">
      {(["privacy", "terms"] as const).map((page) => (
        <Link key={page} href={`/${page}`} className="flex min-h-tap items-center underline underline-offset-4">
          {t[page]}
        </Link>
      ))}
    </p>
  );
}
