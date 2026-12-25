"use client";

import type { ComponentProps } from "react";
import { uiText } from "@/lib/ui-text";
import { useLanguage } from "@/lib/use-language";
import { useMeanings } from "@/lib/use-meanings";
import { wordKey } from "@/lib/words";
import { ChapterEnd } from "./chapter-end";
import { Passage } from "./passage";

type Props = Omit<ComponentProps<typeof Passage>, "find" | "onTapWord" | "end" | "titleLang"> & {
  /** The address of the prepared word meanings. */
  meanings: string;
};

/** A passage whose word meanings ship with the app. */
export function AlicePassage({ meanings: src, ...props }: Props) {
  const { meanings, retry } = useMeanings(src);
  return (
    <Passage
      {...props}
      titleLang={props.lang}
      onTapWord={retry}
      find={({ side, text }) =>
        typeof meanings === "string"
          ? meanings
          : meanings[side === "translation" ? props.lang : props.sourceLang]?.[wordKey(text)]
      }
      end={<ChapterEnd ui={uiText(useLanguage()).lang} number={props.number} />}
    />
  );
}
