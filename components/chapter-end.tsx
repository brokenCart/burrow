import { uiText } from "@/lib/ui-text";
import type { LanguageCode } from "@/lib/config/languages";
import { LinkButton } from "./button";

/** What comes after the last card. */
export function ChapterEnd({
  ui,
  number,
  next = "demo",
}: {
  ui: LanguageCode;
  /** Left out for a part without a number, such as an introduction. */
  number?: number;
  /** The address of the next chapter, or why there is none: the demo is only one chapter long. */
  next?: "demo" | "none" | (string & {});
}) {
  const { t } = uiText(ui);
  const missing = next === "demo" || next === "none";
  return (
    <div className="flex flex-col items-start gap-5">
      <div>
        {number && <p className="text-title font-semibold">{t.chapterEnd(number)}</p>}
        {missing && <p className="text-muted">{next === "demo" ? t.demoEnd : t.bookEnd}</p>}
      </div>
      <LinkButton href={missing ? "/" : next}>{missing ? t.toLibrary : t.nextChapter}</LinkButton>
    </div>
  );
}
