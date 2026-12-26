import type { Metadata } from "next";
import { WordList } from "@/components/word-list";
import { uiText } from "@/lib/ui-text";

export const metadata: Metadata = { title: uiText("hi").t.myWords };

/** The words are only on the reader's device, so the list is put together there. */
export default function WordsPage() {
  return <WordList />;
}
