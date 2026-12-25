import type { Metadata } from "next";
import { Passage } from "@/components/passage";
import { ALICE_CHAPTERS } from "@/lib/alice";

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(ALICE_CHAPTERS).map((chapterId) => ({ chapterId }));

export async function generateMetadata({ params }: PageProps<"/alice/[chapterId]/passage">): Promise<Metadata> {
  return { title: ALICE_CHAPTERS[(await params).chapterId]!.languages.hi!.chapterTitle };
}

export default async function PassagePage({ params }: PageProps<"/alice/[chapterId]/passage">) {
  return <Passage {...ALICE_CHAPTERS[(await params).chapterId]!} />;
}
