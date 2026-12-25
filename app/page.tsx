import { Library } from "@/components/library";
import { ALICE_CHAPTERS } from "@/lib/alice";

export default function LibraryPage() {
  const { pictures, languages } = ALICE_CHAPTERS.c1!;
  const { title, author } = languages.hi!;
  return <Library featured={{ id: "alice", href: "/alice/c1", picture: pictures["c1-i2"]!, names: { hi: { title, author } } }} />;
}
