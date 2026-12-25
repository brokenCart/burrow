import { Library } from "@/components/library";
import { ALICE_CHAPTERS } from "@/lib/alice";
import type { LanguageCode } from "@/lib/config/languages";

export default function LibraryPage() {
  const { pictures, languages } = ALICE_CHAPTERS.c1!;
  return (
    <Library
      featured={{
        id: "alice",
        href: "/alice/c1",
        picture: pictures["c1-i2"]!,
        ready: Object.keys(languages) as LanguageCode[],
      }}
    />
  );
}
