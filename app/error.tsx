"use client";

import { LinkButton, OutlineButton } from "@/components/button";
import { Message } from "@/components/message";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";

/** Shown if a screen breaks. Books and saved passages are untouched. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  const { t } = uiText(useLanguage());
  return (
    <Message
      action={
        <div className="flex flex-wrap gap-3">
          <OutlineButton onClick={reset}>{t.tryAgain}</OutlineButton>
          <LinkButton href="/">{t.toLibrary}</LinkButton>
        </div>
      }
    >
      {t.problems.unavailable}
    </Message>
  );
}
