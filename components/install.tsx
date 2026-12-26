import { useRef } from "react";
import type { LanguageCode } from "@/lib/config/languages";
import { askToInstall, useInstallWay } from "@/lib/install";
import { uiText } from "@/lib/ui-text";
import { AddIcon, DownloadIcon, SendIcon } from "./icons";
import { SheetClose } from "./word-sheet";

/** Puts Burrow on the reader's device as an app. Its place is kept even when it isn't shown, so that nothing moves. */
export function InstallButton({ ui }: { ui: LanguageCode }) {
  const { t } = uiText(ui);
  const way = useInstallWay();
  const steps = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => (way === "ask" ? askToInstall() : steps.current!.showModal())}
        className={`-mt-1 -mb-3 flex min-h-tap shrink-0 items-center rounded-control ${way ? "arrive" : "invisible"}`}
      >
        <span className="flex h-8 items-center gap-1.5 rounded-control border-[1.5px] border-ink px-2.5 pt-1 text-label font-semibold [&>svg]:-mt-1">
          <DownloadIcon />
          {t.install}
        </span>
      </button>
      <dialog
        ref={steps}
        aria-labelledby="install-title"
        // Only the space around the sheet is the dialog itself.
        onClick={(event) => event.target === event.currentTarget && steps.current!.close()}
        className="sheet panel fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none bg-ink text-body text-white"
      >
        <div className="mx-auto max-w-2xl px-gutter pt-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
          <div className="flex items-start justify-between gap-2">
            <h2 id="install-title" className="text-title font-semibold">
              {t.installTitle}
            </h2>
            <SheetClose label={t.close} onClick={() => steps.current!.close()} />
          </div>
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
        </div>
      </dialog>
    </>
  );
}
