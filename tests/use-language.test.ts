import { expect, it } from "vitest";
import { guessLanguage } from "@/lib/use-language";

it.each([
  [["ta-IN", "en"], "ta"],
  // Many phones in India list English first.
  [["en-IN", "en", "bn-IN"], "bn"],
  [["en-US", "en"], "en"],
  [["fr-FR", "en"], "en"],
  [["fr-FR"], "hi"],
  [[], "hi"],
])("starts in the right language for a browser that asks for %j", (wanted, lang) => {
  expect(guessLanguage(wanted)).toBe(lang);
});
