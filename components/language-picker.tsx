import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { smoothly } from "@/lib/smoothly";
import { uiText } from "@/lib/ui-text";
import { setLanguage } from "@/lib/use-language";
import { Dropdown, DropdownArrow } from "./dropdown";

const OPTIONS = (Object.keys(LANGUAGES) as LanguageCode[]).map((lang) => ({
  value: lang,
  lang,
  name: LANGUAGES[lang].name,
  typed: LANGUAGES[lang].english,
}));

export function LanguagePicker({
  value,
  ui,
  onPick = setLanguage,
}: {
  value: LanguageCode;
  ui: LanguageCode;
  onPick?: (lang: LanguageCode) => void;
}) {
  return (
    <Dropdown label={uiText(ui).t.language} value={value} options={OPTIONS} onPick={(lang) => smoothly(() => onPick(lang))} className="group rounded-control outline-ink!">
      <span
        lang={value}
        className="flex h-8 items-center gap-1.5 rounded-control border-[1.5px] border-ink px-2.5 pt-1 text-label font-semibold transition-colors group-hover:bg-ink/8 group-active:bg-ink/15 group-aria-expanded:bg-ink/15"
      >
        {LANGUAGES[value].name}
        <DropdownArrow />
      </span>
    </Dropdown>
  );
}
