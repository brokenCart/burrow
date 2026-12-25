import { uiText } from "@/lib/ui-text";
import type { LanguageCode } from "@/lib/config/languages";
import { LinkButton } from "./button";

/** What comes after the last card or paragraph. */
export function ChapterEnd({ ui, number, action }: { ui: LanguageCode; number: number; action: { href: string; label: string } }) {
  const { t } = uiText(ui);
  return (
    <div className="flex flex-col items-start gap-5">
      <div>
        <p className="text-title font-semibold">{t.chapterEnd(number)}</p>
        <p className="text-muted">{t.nextLater}</p>
      </div>
      <LinkButton href={action.href}>{action.label}</LinkButton>
    </div>
  );
}
