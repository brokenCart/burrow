import { SITE } from "@/lib/config/site";

/** Stands in until milestone 3 builds the library here. */
export default function Home() {
  return (
    <main className="p-gutter">
      <h1 className="font-reading text-headline font-medium">{SITE.name}</h1>
      <p lang="hi">{SITE.tagline.hi}</p>
      <p>{SITE.tagline.en}</p>
    </main>
  );
}
