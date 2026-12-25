import { uiText } from "@/lib/ui-text";
import type { LanguageCode } from "@/lib/config/languages";
import { LinkButton } from "./button";

/** What comes after the last card. */
export function ChapterEnd({
  ui,
  number,
  next = "later",
}: {
  ui: LanguageCode;
  /** Left out for a part without a number, such as an introduction. */
  number?: number;
  /** The address of the next chapter, or why there is none. */
  next?: "later" | "none" | (string & {});
}) {
  const { t } = uiText(ui);
  const missing = next === "later" || next === "none";
  return (
    <div className="flex flex-col items-start gap-5">
      <div>
        {number && <p className="text-title font-semibold">{t.chapterEnd(number)}</p>}
        {missing && <p className="text-muted">{next === "later" ? t.nextLater : t.bookEnd}</p>}
      </div>
      <LinkButton href={missing ? "/" : next}>{missing ? t.toLibrary : t.nextChapter}</LinkButton>
    </div>
  );
}
