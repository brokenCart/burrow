"use client";

import Link from "next/link";
import { LEGAL, withLinks } from "@/lib/legal";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { useTitle } from "@/lib/use-title";
import { LanguagePicker } from "./language-picker";
import { Back } from "./skeleton";

/** The privacy policy or the terms, in the reader's language. The English version is the one that counts. */
export function LegalPage({ page }: { page: "privacy" | "terms" }) {
  const { lang: ui, t } = uiText(useLanguage());
  const { translated, [page]: text } = LEGAL[ui];
  useTitle(t[page]);

  return (
    <main lang={ui} className="mx-auto max-w-2xl pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
      <header className="relative z-10 flex items-start justify-between pr-gutter pl-2.5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <Back />
        {/* The language question doesn't cover this page, so the language can be changed here. */}
        <LanguagePicker value={ui} ui={ui} />
      </header>
      <article className="px-gutter pt-4 wrap-break-word [&_a]:underline [&_a]:underline-offset-4 [&_li]:mt-2 [&_section>p]:mt-2 [&_ul]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="font-reading text-headline font-medium text-balance">{t[page]}</h1>
        <p className="mt-1.5 text-label text-muted">{text.updated}</p>
        {translated && <p className="mt-1.5 text-label text-muted">{translated}</p>}
        <p className="mt-6">
          <Linked text={text.intro} />
        </p>
        {text.parts.map(({ title, body }) => (
          <section key={title} className="mt-8">
            <h2 className="text-section font-semibold">{title}</h2>
            {body.map((block, i) =>
              typeof block === "string" ? (
                <p key={i}>
                  <Linked text={block} />
                </p>
              ) : (
                <ul key={i}>
                  {block.map((item) => (
                    <li key={item}>
                      <Linked text={item} />
                    </li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
      </article>
    </main>
  );
}

const Linked = ({ text }: { text: string }) =>
  withLinks(text).map(({ text, href }, i) =>
    !href ? (
      text
    ) : href.startsWith("/") ? (
      <Link key={i} href={href}>
        {text}
      </Link>
    ) : (
      <a key={i} href={href}>
        {text}
      </a>
    ),
  );
