"use client";

import { type ComponentProps, useLayoutEffect, useSyncExternalStore } from "react";
import type { ChapterText } from "@/lib/alice";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import type { Card } from "@/lib/types";
import { uiText } from "@/lib/ui-text";
import { pickReady, useLanguage } from "@/lib/use-language";
import { useMeanings } from "@/lib/use-meanings";
import { useTitle } from "@/lib/use-title";
import { wordKey } from "@/lib/words";
import { ChapterEnd } from "./chapter-end";
import { Passage } from "./passage";

type PassageProps = ComponentProps<typeof Passage>;

/** What a passage page needs in one language. */
export type PassageText = Pick<ChapterText, "chapterTitle" | "meanings" | "translations"> & {
  card: Card;
  /** Missing on the last card. */
  nextCardId?: string;
};

type Shared = Pick<PassageProps, "bookId" | "feed" | "number" | "sourceLang" | "blocks" | "pictures">;

const never = () => () => {};

/** Saved sentences remember their language, which may not be the one in use now. */
function useSavedLanguage() {
  const saved = useSyncExternalStore(never, () => new URLSearchParams(location.search).get("in"), () => null);
  return saved && saved in LANGUAGES ? (saved as LanguageCode) : undefined;
}

/** A passage that ships with the app, in the reader's language. */
export function AlicePassage({
  languages,
  ...shared
}: Shared & { languages: Partial<Record<LanguageCode, PassageText>> }) {
  const wanted = useLanguage();
  const { lang, text } = pickReady(languages, useSavedLanguage() ?? wanted);
  return <ReadyPassage key={`${lang} ${text.card.id}`} {...shared} {...text} lang={lang} />;
}

function ReadyPassage({ meanings: src, ...props }: Shared & PassageText & { lang: LanguageCode }) {
  const { lang, feed, card, sourceLang } = props;
  const { meanings, retry } = useMeanings(src);
  useTitle(card.headline);

  // The page is built in Hindi, so in another language the paragraph in the address has moved.
  useLayoutEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, []);

  return (
    <Passage
      {...props}
      href={`${feed}/${card.id}?in=${lang}`}
      titleLang={lang}
      onTapWord={retry}
      find={({ side, text }) =>
        typeof meanings === "string" ? meanings : meanings[side === "translation" ? lang : sourceLang]?.[wordKey(text)]
      }
      end={<ChapterEnd ui={uiText(useLanguage()).lang} number={props.number} />}
    />
  );
}
