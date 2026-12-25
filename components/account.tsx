"use client";

import { useEffect, useState } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { signedInEmail, signIn, signOut, useInAppBrowser } from "@/lib/sign-in";
import { uiText } from "@/lib/ui-text";
import { useOnline } from "@/lib/use-online";

/** Shows who is signed in. Nobody has to be, so it stays quiet at the end of the page. */
export function Account({ ui }: { ui: LanguageCode }) {
  const { t } = uiText(ui);
  const inApp = useInAppBrowser();
  const online = useOnline();
  /** Undefined until it is known, null when nobody is signed in. */
  const [email, setEmail] = useState<string | null>();
  const [state, setState] = useState<"ready" | "busy" | "failed">("ready");

  useEffect(() => {
    if (online) signedInEmail().then(setEmail, () => {});
  }, [online]);

  if (!online) {
    return (
      <p role="status" className="max-w-md border-t border-rule pt-4 text-label text-muted">
        {t.offlineNote}
      </p>
    );
  }
  if (email === undefined || (inApp && email === null)) return null;

  async function press() {
    setState("busy");
    try {
      if (email === null) return await signIn();
      await signOut();
      setEmail(null);
      setState("ready");
    } catch {
      setState("failed");
    }
  }

  return (
    <section aria-label={t.account} className="max-w-md border-t border-rule pt-4 text-label">
      <p className="break-words text-muted">{email === null ? t.whySignIn : t.signedInAs(email)}</p>
      <button
        type="button"
        onClick={press}
        disabled={state === "busy"}
        className="min-h-tap font-semibold underline underline-offset-4 disabled:text-muted"
      >
        {email === null ? t.signIn : t.signOut}
      </button>
      <p role="status">{state === "failed" && (email === null ? t.signInFailed : t.signOutFailed)}</p>
    </section>
  );
}
