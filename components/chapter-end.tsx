import { uiText } from "@/lib/ui-text";
import type { LanguageCode } from "@/lib/config/languages";
import { LinkButton } from "./button";

/** What comes after the last card. */
export function ChapterEnd({ ui, number }: { ui: LanguageCode; number: number }) {
  const { t } = uiText(ui);
  return (
    <div className="flex flex-col items-start gap-5">
      <div>
        <p className="text-title font-semibold">{t.chapterEnd(number)}</p>
        <p className="text-muted">{t.nextLater}</p>
      </div>
      <LinkButton href="/">{t.toLibrary}</LinkButton>
    </div>
  );
}
