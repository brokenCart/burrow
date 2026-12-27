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
import { PassageEnd } from "./passage-end";

type PassageProps = ComponentProps<typeof Passage>;

/** What the page needs in one language. */
export type PassageText = Pick<ChapterText, "chapterTitle" | "meanings"> & Pick<PassageProps, "translations">;

type Shared = Pick<PassageProps, "bookId" | "feed" | "number" | "sourceLang" | "blocks" | "card" | "cards" | "pictures"> & {
  /** Missing after the last card, and for a whole chapter. */
  nextCardId?: string;
  chapterId: string;
  /** All the cards of the chapter. */
  cardIds: string[];
  /** How many sentences the whole chapter has. */
  sentences: number;
};

const never = () => () => {};

/** Saved sentences remember their language, which may not be the one in use now. */
function useSavedLanguage() {
  const saved = useSyncExternalStore(never, () => new URLSearchParams(location.search).get("in"), () => null);
  return saved && saved in LANGUAGES ? (saved as LanguageCode) : undefined;
}

/** A chapter that ships with the app, or one card's part of it, in the reader's language. */
export function AlicePassage({
  languages,
  ...shared
}: Shared & { languages: Partial<Record<LanguageCode, PassageText>> }) {
  const wanted = useLanguage();
  const { lang, text } = pickReady(languages, useSavedLanguage() ?? wanted);
  return <ReadyPassage key={`${lang} ${shared.card?.id}`} {...shared} {...text} lang={lang} />;
}

function ReadyPassage({ meanings: src, nextCardId, chapterId, cardIds, sentences, ...props }: Shared & PassageText & { lang: LanguageCode }) {
  const { bookId, lang, sourceLang, feed, card, number, chapterTitle, pictures } = props;
  const wanted = useLanguage();
  const { lang: ui } = uiText(wanted);
  // A saved passage can be in another language than the reader's.
  const inLang = lang === wanted ? "" : `?in=${lang}`;
  const { title, author } = uiText(lang).t.alice;
  const end = (
    <ChapterEnd
      ui={ui}
      number={number}
      finish={{
        bookId,
        chapterId,
        feed,
        lang,
        sentences,
        title: { text: title, lang },
        author: { text: author, lang },
        number,
        chapterTitle,
        picture: Object.values(pictures).at(-1),
        cardIds: card && cardIds,
      }}
    />
  );
  const { meanings, retry } = useMeanings(src);
  useTitle(chapterTitle);

  return (
    <Passage
      {...props}
      titleLang={lang}
      book={title}
      onTapWord={retry}
      find={({ side, text }) =>
        typeof meanings === "string" ? meanings : meanings[side === "translation" ? lang : sourceLang]?.[wordKey(text)]
      }
      end={
        card ? (
          <PassageEnd
            ui={ui}
            next={nextCardId && `${feed}/${nextCardId}${inLang}`}
            whole={`${feed}/read${inLang}#${card.sentenceIds[0]}`}
          >
            {end}
          </PassageEnd>
        ) : (
          end
        )
      }
    />
  );
}
