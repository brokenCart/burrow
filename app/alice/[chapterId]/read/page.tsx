import type { Metadata } from "next";
import { AlicePassage, type PassageText } from "@/components/alice-passage";
import { ALICE_CHAPTERS } from "@/lib/alice";
import { sentencesOf } from "@/lib/make-chapter";

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(ALICE_CHAPTERS).map((chapterId) => ({ chapterId }));

export const metadata: Metadata = { title: ALICE_CHAPTERS.c1!.languages.hi!.chapterTitle };

/** The whole chapter on one page, in every language it ships in. */
export default async function ReadPage({ params }: PageProps<"/alice/[chapterId]/read">) {
  const { chapterId } = await params;
  const { chapter, languages, ...rest } = ALICE_CHAPTERS[chapterId]!;
  const texts = Object.fromEntries(
    Object.entries(languages).map(([lang, { chapterTitle, meanings, translations }]): [string, PassageText] => [
      lang,
      { chapterTitle, meanings, translations: translations.map(({ sentenceId, text }) => ({ sentenceId, text })) },
    ]),
  );
  // A card covers the same sentences in every language.
  const cards = languages.hi!.cards.map(({ id, sentenceIds }) => ({ id, sentenceIds }));
  return (
    <AlicePassage
      {...rest}
      chapterId={chapterId}
      feed={`/alice/${chapterId}`}
      blocks={chapter.blocks}
      cards={cards}
      cardIds={cards.map(({ id }) => id)}
      sentences={sentencesOf(chapter).length}
      languages={texts}
    />
  );
}
