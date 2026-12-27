"use client";

import { type ReactNode, useState } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import type { Problem } from "@/lib/live";
import { signIn, useInAppBrowser } from "@/lib/sign-in";
import { uiText } from "@/lib/ui-text";
import { useOnline } from "@/lib/use-online";
import { OutlineButton } from "./button";
import { LegalLinks } from "./legal-links";

/** Why something live didn't happen, and what the reader can do about it. */
export function ProblemNote({
  why,
  what,
  ui,
  onRetry,
  children,
}: {
  why: Problem;
  what: "chapter" | "pages" | "meaning" | "audio";
  ui: LanguageCode;
  onRetry?: () => void;
  /** Another way to go on. */
  children?: ReactNode;
}) {
  const { t } = uiText(ui);
  const inApp = useInAppBrowser();
  const online = useOnline();
  const [state, setState] = useState<"ready" | "leaving" | "failed">("ready");
  const time = why.resetsAt
    ? new Intl.DateTimeFormat(ui, { hour: "numeric", minute: "2-digit", numberingSystem: "latn" }).format(new Date(why.resetsAt))
    : "";

  const { problem } = why;
  const text =
    problem === "readerLimit"
      ? t.problems.readerLimit(t.limitOf[what], time)
      : problem === "siteLimit"
        ? t.problems.siteLimit(time)
        : t.problems[problem];

  const start = () => {
    setState("leaving");
    signIn().catch(() => setState("failed"));
  };
  const canRetry = onRetry && ["offline", "busy", "sarvam", "unavailable"].includes(problem);

  return (
    <div className="flex max-w-md flex-col items-start gap-3">
      <p>{text}</p>
      {problem === "signIn" &&
        (inApp ? (
          <p className="font-semibold">{t.openInBrowser}</p>
        ) : (
          <OutlineButton onClick={start} disabled={state === "leaving"}>
            {t.signIn}
          </OutlineButton>
        ))}
      {state === "failed" && <p>{t.signInFailed}</p>}
      {canRetry && <OutlineButton onClick={onRetry} disabled={!online}>{t.tryAgain}</OutlineButton>}
      {children}
      {problem === "signIn" && !inApp && <LegalLinks ui={ui} />}
    </div>
  );
}
