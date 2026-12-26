import { ToReading } from "@/components/to-reading";

/** An address from when each card had a page of its own. */
export default async function OldPassagePage({ params }: PageProps<"/book/[bookId]/[chapterId]/[cardId]">) {
  const { bookId, chapterId, cardId } = await params;
  return <ToReading feed={`/book/${bookId}/${chapterId}`} cardId={cardId} />;
}
