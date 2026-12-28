"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import type { Picture } from "@/lib/alice";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { LEGAL_PAGES, SITE } from "@/lib/config/site";
import { uiText } from "@/lib/ui-text";
import { currentLanguage, setLanguage, useHasChosen, useLanguage, useShowPage } from "@/lib/use-language";
import { LineArt } from "./line-art";

/**
 * Asks for the reader's language before anything else, once on each device. It covers whatever
 * page they came to, which stays where it is underneath. Until they answer, the question is in
 * the language their browser suggests. Laid out like the library, which usually comes next.
 */
export function ChooseLanguage({ picture }: { picture: Picture }) {
  const isLegal = LEGAL_PAGES.includes(usePathname());
  const asking = !useHasChosen() && !isLegal;
  const { lang: ui, t } = uiText(useLanguage());
  const dialog = useRef<HTMLDialogElement>(null);
  const question = useRef<HTMLHeadingElement>(null);

  // Before the question opens, because nothing hidden can take the focus.
  useShowPage();
  useLayoutEffect(() => {
    if (!asking) return;
    dialog.current!.showModal();
    // Or the first language would look as if it were already picked.
    question.current!.focus();
  }, [asking]);

  if (!asking) return null;
  return (
    <dialog
      ref={dialog}
      lang={ui}
      aria-labelledby="choose-language"
      // Escape accepts the suggested language.
      onClose={() => setLanguage(currentLanguage())}
      className="size-full max-h-none max-w-none overflow-y-auto bg-white pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-ink"
    >
      <div className="flex min-h-full flex-col md:grid md:grid-cols-2">
        <div className="flex flex-1 flex-col bg-card-red px-gutter pt-[calc(env(safe-area-inset-top)+0.75rem)]">
          <p lang="en" className="text-headline font-bold">
            {SITE.name}
          </p>
          <p className="max-w-64 text-label">{SITE.tagline[ui]}</p>
          <div className="relative mt-6 min-h-32 flex-1 max-md:landscape:hidden">
            <LineArt picture={picture} alt="" className="absolute inset-0 size-full object-contain object-bottom" />
          </div>
        </div>
        <div className="flex flex-col px-gutter pt-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] md:justify-center md:px-12">
          <div className="w-full max-w-md">
            <h2
              ref={question}
              id="choose-language"
              tabIndex={-1}
              className="font-reading text-subhead font-medium text-balance outline-none"
            >
              {t.chooseLanguage}
            </h2>
            <p className="mt-1 text-label text-pretty text-muted">{t.chooseLanguageNote}</p>
            <ul className="mt-4 grid grid-cols-2 gap-x-6">
              {(Object.keys(LANGUAGES) as LanguageCode[]).map((lang) => (
                <li key={lang} className="border-t border-rule">
                  <button
                    type="button"
                    lang={lang}
                    onClick={() => setLanguage(lang)}
                    className="press -mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center px-2 text-left font-names text-title font-semibold"
                  >
                    {LANGUAGES[lang].name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </dialog>
  );
}
