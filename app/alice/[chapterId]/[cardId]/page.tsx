import type { Metadata } from "next";
import { AlicePassage, type PassageText } from "@/components/alice-passage";
import { ALICE_CHAPTERS } from "@/lib/alice";
import { sentencesOf } from "@/lib/make-chapter";
import { cardPassage } from "@/lib/reading";

export const dynamicParams = false;
/** A card has the same ID in every language, because it covers the same sentences. */
export const generateStaticParams = () =>
  Object.entries(ALICE_CHAPTERS).flatMap(([chapterId, { languages }]) =>
    languages.hi!.cards.map((card) => ({ chapterId, cardId: card.id })),
  );

export const metadata: Metadata = { title: ALICE_CHAPTERS.c1!.languages.hi!.chapterTitle };

/** Only the part of the chapter that one card covers, in every language it ships in. */
export default async function CardPage({ params }: PageProps<"/alice/[chapterId]/[cardId]">) {
  const { chapterId, cardId } = await params;
  const { chapter, languages, ...rest } = ALICE_CHAPTERS[chapterId]!;
  const { cards } = languages.hi!;
  const at = cards.findIndex(({ id }) => id === cardId);
  const { id, sentenceIds, imageId } = cards[at]!;
  const texts = Object.fromEntries(
    Object.entries(languages).map(([lang, { chapterTitle, meanings, translations }]): [string, PassageText] => [
      lang,
      {
        chapterTitle,
        meanings,
        translations: translations
          .filter(({ sentenceId }) => sentenceIds.includes(sentenceId))
          .map(({ sentenceId, text }) => ({ sentenceId, text })),
      },
    ]),
  );
  return (
    <AlicePassage
      {...rest}
      chapterId={chapterId}
      feed={`/alice/${chapterId}`}
      cardIds={cards.map(({ id }) => id)}
      sentences={sentencesOf(chapter).length}
      card={{ id, sentenceIds }}
      nextCardId={cards[at + 1]?.id}
      blocks={cardPassage(chapter.blocks, { sentenceIds, imageId })}
      cards={[{ id, sentenceIds }]}
      languages={texts}
    />
  );
}
