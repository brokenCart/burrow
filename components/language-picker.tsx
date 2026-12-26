import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";
import { setLanguage } from "@/lib/use-language";
import { DownIcon } from "./icons";

const ALL = Object.keys(LANGUAGES) as LanguageCode[];

/** The phone's own picker, laid invisibly over a button that shows the current language. */
export function LanguagePicker({
  value,
  ui,
  ready = ALL,
  onPick = setLanguage,
}: {
  value: LanguageCode;
  ui: LanguageCode;
  /** The languages that can be chosen here. The others are listed but disabled. */
  ready?: LanguageCode[];
  onPick?: (lang: LanguageCode) => void;
}) {
  const { t } = uiText(ui);
  const later = ALL.filter((lang) => !ready.includes(lang));
  const options = (langs: LanguageCode[], disabled = false) =>
    langs.map((lang) => (
      <option key={lang} value={lang} lang={lang} disabled={disabled}>
        {LANGUAGES[lang].name}
      </option>
    ));

  return (
    <div className="relative flex min-h-tap shrink-0 items-center rounded-control outline-offset-2 outline-ink has-focus-visible:outline-3">
      <span
        lang={value}
        aria-hidden
        className="flex h-8 items-center gap-1.5 rounded-control border-[1.5px] border-ink px-2.5 pt-1 text-label font-semibold"
      >
        {LANGUAGES[value].name}
        <span className="-mt-1">
          <DownIcon />
        </span>
      </span>
      <select
        aria-label={t.language}
        value={value}
        onChange={(event) => onPick(event.target.value as LanguageCode)}
        className="absolute inset-0 w-full cursor-pointer appearance-none rounded-control opacity-0"
      >
        {later.length === 0 ? (
          options(ready)
        ) : (
          <>
            <optgroup label={t.ready}>{options(ready)}</optgroup>
            <optgroup label={t.notReady}>{options(later, true)}</optgroup>
          </>
        )}
      </select>
    </div>
  );
}
