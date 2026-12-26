"use client";

import { type ComponentProps, useSyncExternalStore } from "react";
import type { ChapterText } from "@/lib/alice";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { uiText } from "@/lib/ui-text";
import { pickReady, useLanguage } from "@/lib/use-language";
import { useMeanings } from "@/lib/use-meanings";
import { useTitle } from "@/lib/use-title";
import { wordKey } from "@/lib/words";
import { ChapterEnd } from "./chapter-end";
import { Passage } from "./passage";

type PassageProps = ComponentProps<typeof Passage>;

/** What the page needs in one language. */
export type PassageText = Pick<ChapterText, "chapterTitle" | "meanings"> & Pick<PassageProps, "translations">;

type Shared = Pick<PassageProps, "bookId" | "feed" | "number" | "sourceLang" | "blocks" | "cards" | "pictures">;

const never = () => () => {};

/** Saved sentences remember their language, which may not be the one in use now. */
function useSavedLanguage() {
  const saved = useSyncExternalStore(never, () => new URLSearchParams(location.search).get("in"), () => null);
  return saved && saved in LANGUAGES ? (saved as LanguageCode) : undefined;
}

/** A chapter that ships with the app, in the reader's language. */
export function AlicePassage({
  languages,
  ...shared
}: Shared & { languages: Partial<Record<LanguageCode, PassageText>> }) {
  const wanted = useLanguage();
  const { lang, text } = pickReady(languages, useSavedLanguage() ?? wanted);
  return <ReadyPassage key={lang} {...shared} {...text} lang={lang} />;
}

function ReadyPassage({ meanings: src, ...props }: Shared & PassageText & { lang: LanguageCode }) {
  const { lang, sourceLang } = props;
  const { meanings, retry } = useMeanings(src);
  useTitle(props.chapterTitle);

  return (
    <Passage
      {...props}
      titleLang={lang}
      book={uiText(lang).t.alice.title}
      onTapWord={retry}
      find={({ side, text }) =>
        typeof meanings === "string" ? meanings : meanings[side === "translation" ? lang : sourceLang]?.[wordKey(text)]
      }
      end={<ChapterEnd ui={uiText(useLanguage()).lang} number={props.number} />}
    />
  );
}
