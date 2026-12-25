import { LiveFeedPage } from "@/components/live-book";

/** The book is only on the reader's device, so the page is put together there. */
export default async function Page({ params }: PageProps<"/book/[bookId]/[chapterId]">) {
  return <LiveFeedPage {...await params} />;
}
