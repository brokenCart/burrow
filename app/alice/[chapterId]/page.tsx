import type { Metadata } from "next";
import { Feed } from "@/components/feed";
import { ALICE_CHAPTERS } from "@/lib/alice";

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(ALICE_CHAPTERS).map((chapterId) => ({ chapterId }));

export const metadata: Metadata = { title: ALICE_CHAPTERS.c1!.languages.hi!.title };

export default async function FeedPage({ params }: PageProps<"/alice/[chapterId]">) {
  return <Feed {...ALICE_CHAPTERS[(await params).chapterId]!} />;
}
