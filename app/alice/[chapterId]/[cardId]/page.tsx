import type { Metadata } from "next";
import { AlicePassage, type PassageText } from "@/components/alice-passage";
import { ALICE_CHAPTERS } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";
import { cardPassage } from "@/lib/reading";

export const dynamicParams = false;
/** A card has the same ID in every language, because it covers the same sentences. */
export const generateStaticParams = () =>
  Object.entries(ALICE_CHAPTERS).flatMap(([chapterId, { languages }]) =>
    languages.hi!.cards.map((card) => ({ chapterId, cardId: card.id })),
  );

type Props = PageProps<"/alice/[chapterId]/[cardId]">;

/** The card in every language, and only the part of the chapter that it covers. */
async function load({ params }: Props) {
  const { chapterId, cardId } = await params;
  const { chapter, languages, ...rest } = ALICE_CHAPTERS[chapterId]!;
  const texts: Partial<Record<LanguageCode, PassageText>> = {};
  for (const [lang, text] of Object.entries(languages)) {
    const at = text.cards.findIndex((card) => card.id === cardId);
    const card = text.cards[at]!;
    texts[lang as LanguageCode] = {
      chapterTitle: text.chapterTitle,
      meanings: text.meanings,
      card,
      nextCardId: text.cards[at + 1]?.id,
      translations: text.translations.filter((item) => card.sentenceIds.includes(item.sentenceId)),
    };
  }
  return { ...rest, feed: `/alice/${chapterId}`, languages: texts, blocks: cardPassage(chapter.blocks, texts.hi!.card) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await load(props)).languages.hi!.card.headline };
}

export default async function PassagePage(props: Props) {
  return <AlicePassage {...await load(props)} />;
}
