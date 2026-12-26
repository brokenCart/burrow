import { Library } from "@/components/library";
import { ALICE_CHAPTERS } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";

export default function LibraryPage() {
  const { pictures, languages } = ALICE_CHAPTERS.c1!;
  return (
    <Library
      picture={pictures["c1-i2"]!}
      demo={{
        id: "alice",
        href: "/alice/c1",
        cover: pictures["c1-i1"]!,
        ready: Object.keys(languages) as LanguageCode[],
      }}
    />
  );
}
