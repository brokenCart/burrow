import type { Metadata } from "next";
import { AliceFeed } from "@/components/alice-feed";
import { ALICE_CHAPTERS } from "@/lib/alice";

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(ALICE_CHAPTERS).map((chapterId) => ({ chapterId }));

export const metadata: Metadata = { title: ALICE_CHAPTERS.c1!.languages.hi!.title };

export default async function FeedPage({ params }: PageProps<"/alice/[chapterId]">) {
  const { languages, ...rest } = ALICE_CHAPTERS[(await params).chapterId]!;
  // The translations are only read on the passage pages, and would make this one far bigger.
  const texts = Object.fromEntries(
    Object.entries(languages).map(([lang, { title, author, chapterTitle, audio, timings, meanings, cards }]) => [
      lang,
      { title, author, chapterTitle, audio, timings, meanings, cards },
    ]),
  );
  return <AliceFeed {...rest} languages={texts} />;
}
