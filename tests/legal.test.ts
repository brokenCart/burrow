import { describe, expect, it } from "vitest";
import { LANGUAGES, type LanguageCode } from "@/lib/config/languages";
import { LEGAL, withLinks } from "@/lib/legal";
import type { LegalPageText } from "@/lib/legal/en";
import { uiText } from "@/lib/ui-text";

const SCRIPTS = [
  "Devanagari", "Bengali", "Tamil", "Telugu", "Kannada", "Malayalam", "Gujarati", "Gurmukhi", "Oriya",
];
const PAGES = ["privacy", "terms"] as const;

/** Every paragraph and list item, in order. */
const lines = ({ updated, intro, parts }: LegalPageText) => [
  updated,
  intro,
  ...parts.flatMap(({ title, body }) => [title, ...body.flat()]),
];
/** What has to be the same in every language: the paragraphs and lists, and the numbers and links in each. */
const shape = ({ parts }: LegalPageText) =>
  parts.map(({ body }) => body.map((block) => (typeof block === "string" ? "paragraph" : block.length)));
const facts = (page: LegalPageText) =>
  lines(page).map((line) => ({
    numbers: (line.match(/\d+/g) ?? []).sort(),
    links: withLinks(line).flatMap(({ href }) => href ?? []),
  }));

describe.each(Object.keys(LANGUAGES) as LanguageCode[])("the legal pages in %s", (lang) => {
  const text = LEGAL[lang];

  it.each(PAGES)("say the same as the English %s page", (page) => {
    expect(shape(text[page])).toEqual(shape(LEGAL.en[page]));
    expect(facts(text[page])).toEqual(facts(LEGAL.en[page]));
  });

  it("link only to places that exist", () => {
    for (const line of PAGES.flatMap((page) => lines(text[page]))) {
      const pieces = withLinks(line);
      expect(pieces.map((piece) => piece.text).join("")).not.toMatch(/[[\]]/);
      // An unknown name would leave its words without an address.
      expect(pieces.filter(({ href }) => href)).toHaveLength((line.match(/\]\(/g) ?? []).length);
    }
  });

  it("are written in one script", () => {
    const all = [text.translated ?? "", ...PAGES.flatMap((page) => lines(text[page]))].join(" ");
    const found = SCRIPTS.filter((script) => new RegExp(`\\p{Script=${script}}`, "u").test(all));
    const own = LANGUAGES[lang].script;
    expect(found).toEqual(lang === "en" ? [] : [own === "Odia" ? "Oriya" : own]);
  });

  it("name the sign-out button as the library does", () => {
    expect(lines(text.privacy).join(" ")).toContain(uiText(lang).t.signOut);
  });

  it("say that the English version counts, unless they are it", () => {
    expect(!!text.translated).toBe(lang !== "en");
  });
});
