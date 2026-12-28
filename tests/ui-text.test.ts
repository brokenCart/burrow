import { describe, expect, it } from "vitest";
import { ALICE } from "@/lib/alice-book";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { SITE } from "@/lib/config/site";
import { uiText } from "@/lib/ui-text";

const SCRIPTS = {
  Devanagari: /\p{Script=Devanagari}/u, Bengali: /\p{Script=Bengali}/u, Tamil: /\p{Script=Tamil}/u,
  Telugu: /\p{Script=Telugu}/u, Kannada: /\p{Script=Kannada}/u, Malayalam: /\p{Script=Malayalam}/u,
  Gujarati: /\p{Script=Gujarati}/u, Gurmukhi: /\p{Script=Gurmukhi}/u, Odia: /\p{Script=Oriya}/u, Latin: /\p{Script=Latin}/u,
};
type Text = string | ((...args: string[]) => string) | { [key: string]: Text };

/** Every string, with what a reader would see filled in. */
const flatten = (text: Text): string[] =>
  typeof text === "string"
    ? [text]
    : typeof text === "function"
      ? [text(...["hi", "hi", "hi"].slice(0, text.length))]
      : Object.values(text).flatMap(flatten);

describe.each(Object.keys(LANGUAGES) as LanguageCode[])("the interface in %s", (lang) => {
  const texts = [...flatten(uiText(lang).t as unknown as Text), SITE.tagline[lang]];

  it("is written in its own script, and no other Indian one", () => {
    const own = LANGUAGES[lang].script;
    // onlyIn names other languages, each in its own script.
    const plain = texts.filter((text) => !text.includes(LANGUAGES.hi.name) && !text.includes("Hindi"));
    for (const text of plain) {
      expect(text).toMatch(SCRIPTS[own]);
      for (const [name, script] of Object.entries(SCRIPTS)) {
        if (name !== own && name !== "Latin") expect(text).not.toMatch(script);
      }
    }
  });

  it("names every chapter of Alice that can be opened", () => {
    expect(uiText(lang).t.alice.chapters).toHaveLength(ALICE.chapters.length);
  });

  it("keeps the product names in Latin script", () => {
    const { signIn, problems, readingOnBurrow } = uiText(lang).t;
    expect(signIn).toContain("Google");
    expect(problems.signIn).toContain("Burrow");
    expect(readingOnBurrow).toContain("Burrow");
    expect(problems.sarvam).toContain("Sarvam");
  });
});
