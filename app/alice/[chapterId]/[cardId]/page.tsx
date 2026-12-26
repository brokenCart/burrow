import { ToReading } from "@/components/to-reading";
import { ALICE_CHAPTERS } from "@/lib/alice";

export const dynamicParams = false;
export const generateStaticParams = () =>
  Object.entries(ALICE_CHAPTERS).flatMap(([chapterId, { languages }]) =>
    languages.hi!.cards.map((card) => ({ chapterId, cardId: card.id })),
  );

/** An address from when each card had a page of its own. */
export default async function OldPassagePage({ params }: PageProps<"/alice/[chapterId]/[cardId]">) {
  const { chapterId, cardId } = await params;
  return <ToReading feed={`/alice/${chapterId}`} cardId={cardId} />;
}
