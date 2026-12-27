"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ChapterText, ReadyChapter } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";
import { currentLanguage, pickReady, useLanguage } from "@/lib/use-language";
import { uiText } from "@/lib/ui-text";
import { useMeanings } from "@/lib/use-meanings";
import { useTitle } from "@/lib/use-title";
import { wordKey } from "@/lib/words";
import { ChapterEnd } from "./chapter-end";
import { Feed } from "./feed";

/** Alice in a language that ships with the app. Any other language is made live, on its own page. */
export function AliceFeed({
  languages,
  ...rest
}: Omit<ReadyChapter, "languages"> & {
  languages: Partial<Record<LanguageCode, Omit<ChapterText, "translations">>>;
}) {
  const { bookId, chapter, number } = rest;
  const wanted = useLanguage();
  const router = useRouter();
  const { lang, text } = pickReady(languages, wanted);
  const { meanings, retry } = useMeanings(text.meanings);
  useTitle(text.title);

  useEffect(() => {
    if (!languages[currentLanguage()]) router.replace(`/book/${bookId}/${chapter.id}`);
  }, [wanted, languages, bookId, chapter.id, router]);

  return (
    <Feed
      {...rest}
      feed={`/${bookId}/${chapter.id}`}
      back="/"
      lang={lang}
      title={text.title}
      author={text.author}
      titleLang={lang}
      cards={text.cards}
      clipOf={({ id }) => ({ audio: text.audio[id]!, starts: text.timings[id]! })}
      find={(word) => (typeof meanings === "string" ? meanings : meanings[lang]?.[wordKey(word.text)])}
      onTapWord={retry}
      end={<ChapterEnd ui={uiText(lang).lang} number={number} />}
    />
  );
}
