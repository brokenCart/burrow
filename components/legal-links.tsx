import Link from "next/link";
import type { LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";

/** Beside every place where a reader can sign in, and at the end of the library. */
export function LegalLinks({ ui }: { ui: LanguageCode }) {
  const { t } = uiText(ui);
  return (
    <p className="flex flex-wrap gap-x-5 text-label">
      {(["privacy", "terms"] as const).map((page) => (
        <Link key={page} href={`/${page}`} className="flex min-h-tap min-w-tap items-center underline underline-offset-4">
          {t[page]}
        </Link>
      ))}
    </p>
  );
}
