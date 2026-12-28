"use client";

import type { ReactNode } from "react";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { LinkButton } from "./button";

/** A page with only a message: while something opens, or when it can't be shown. */
export function Message({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const { lang: ui } = uiText(useLanguage());
  return (
    <main lang={ui} className="flex min-h-svh flex-col items-start justify-center gap-5 px-gutter md:px-12">
      <p role="status" className="font-reading text-subhead font-medium text-balance">
        {children}
      </p>
      {action}
    </main>
  );
}

export function Missing({ href = "/" }: { href?: string }) {
  const { t } = uiText(useLanguage());
  return (
    <Message action={<LinkButton href={href}>{href === "/" ? t.toLibrary : t.toChapters}</LinkButton>}>{t.notHere}</Message>
  );
}

/** For a page whose shape isn't known yet. */
export function Opening() {
  return (
    <Message>
      <span className="late inline-block">{uiText(useLanguage()).t.opening}</span>
    </Message>
  );
}

export function NoPage() {
  const { t } = uiText(useLanguage());
  return <Message action={<LinkButton href="/">{t.toLibrary}</LinkButton>}>{t.noPage}</Message>;
}
