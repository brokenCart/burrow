import { uiText } from "@/lib/ui-text";
import type { LanguageCode } from "@/lib/config/languages";
import { goBack } from "@/lib/way-back";
import { LinkButton } from "./button";
import { ChapterFinish, type Finish } from "./chapter-finish";

/** What comes after the last card, and after the last line of a chapter. */
export function ChapterEnd({
  ui,
  number,
  next = "demo",
  finish,
}: {
  ui: LanguageCode;
  /** Left out for a part without a number, such as an introduction. */
  number?: number;
  /** The address of the next chapter, or why there is none: the demo is only one chapter long. */
  next?: "demo" | "none" | (string & {});
  /** Given where the text itself ends. Swiping through the cards is not reading the chapter. */
  finish?: Finish;
}) {
  const { t } = uiText(ui);
  const missing = next === "demo" || next === "none";
  return (
    <div className="flex flex-col items-start gap-5">
      <div>
        {number && <p className="mb-1 font-reading text-subhead font-medium text-balance">{t.chapterEnd(number)}</p>}
        {finish && <ChapterFinish ui={ui} finish={finish} />}
        {missing && <p className={`text-muted ${finish ? "mt-5" : ""}`}>{next === "demo" ? t.demoEnd : t.bookEnd}</p>}
      </div>
      <LinkButton href={missing ? "/" : next} onClick={missing ? goBack : undefined}>{missing ? t.toLibrary : t.nextChapter}</LinkButton>
    </div>
  );
}
