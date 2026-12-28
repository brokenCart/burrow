import { useRef } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { askToInstall, useInstallWay } from "@/lib/install";
import { uiText } from "@/lib/ui-text";
import { AddIcon, DownloadIcon, SendIcon } from "./icons";
import { openSheet, Sheet } from "./sheet";

/**
 * Puts Burrow on the reader's device as an app. Shown only where that can be done. On a wide screen
 * it is one of the controls in the header. A phone has no room for it there, so it is a row among the books.
 */
export function Install({ ui, row = false }: { ui: LanguageCode; row?: boolean }) {
  const { t } = uiText(ui);
  const way = useInstallWay();
  const steps = useRef<HTMLDialogElement>(null);

  if (!way) return null;
  const button = (
    <button
      type="button"
      onClick={() => (way === "ask" ? askToInstall() : openSheet(steps))}
      className={`group min-h-tap shrink-0 items-center rounded-control ${row ? "flex" : "arrive mr-1 hidden lg:flex"}`}
    >
      <span className="flex h-8 items-center gap-1.5 rounded-control border-[1.5px] border-ink px-2.5 pt-1 text-label font-semibold transition-colors group-hover:bg-ink/8 group-active:bg-ink/15 [&>svg]:-mt-1">
        <DownloadIcon />
        {t.install}
      </span>
    </button>
  );
  return (
    <>
      {row ? (
        <section className="arrive flex max-w-md items-center justify-between gap-4 border-y border-rule py-3 lg:hidden">
          <p className="min-w-0 font-semibold text-balance">{t.installTitle}</p>
          {button}
        </section>
      ) : (
        button
      )}
      <Sheet ref={steps} title={t.installTitle} close={t.close}>
        <ol className="mt-3 flex flex-col gap-3">
          <li className="flex gap-3">
            <SendIcon />
            <span>{t.installShare}</span>
          </li>
          <li className="flex gap-3">
            <AddIcon />
            <span>
              {t.installChoose}{" "}
              {/* As the phone says it, in English on most of them. */}
              <span lang="en" className="font-semibold">
                Add to Home Screen
              </span>
            </span>
          </li>
        </ol>
        <p className="mt-4 text-label text-rule">{t.installNote}</p>
      </Sheet>
    </>
  );
}
