import type { Metadata } from "next";
import { AlicePassage } from "@/components/alice-passage";
import { ALICE_CHAPTERS } from "@/lib/alice";
import { cardPassage } from "@/lib/reading";

export const dynamicParams = false;
export const generateStaticParams = () =>
  Object.entries(ALICE_CHAPTERS).flatMap(([chapterId, { languages }]) =>
    Object.values(languages).flatMap(({ cards }) => cards.map((card) => ({ chapterId, cardId: card.id }))),
  );

type Props = PageProps<"/alice/[chapterId]/[cardId]">;

/** The card, and only the part of the chapter that it covers. */
async function load({ params }: Props) {
  const { chapterId, cardId } = await params;
  const { chapter, languages, ...rest } = ALICE_CHAPTERS[chapterId]!;
  const text = languages.hi!;
  const at = text.cards.findIndex((card) => card.id === cardId);
  const card = text.cards[at]!;
  return {
    ...rest,
    lang: "hi" as const,
    feed: `/alice/${chapterId}`,
    chapterTitle: text.chapterTitle,
    meanings: text.meanings,
    card,
    nextCardId: text.cards[at + 1]?.id,
    blocks: cardPassage(chapter.blocks, card),
    translations: text.translations.filter((item) => card.sentenceIds.includes(item.sentenceId)),
  };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await load(props)).card.headline };
}

export default async function PassagePage(props: Props) {
  return <AlicePassage {...await load(props)} />;
}
