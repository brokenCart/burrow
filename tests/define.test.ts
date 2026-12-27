import { describe, expect, it } from "vitest";
import { BadAnswerError } from "@/lib/sarvam/chat";
import { definePrompt } from "@/lib/prompts/define";
import { readMeanings } from "@/lib/sarvam/define";

const hindi = { lang: "hi", sourceLang: "en", wordLang: "hi" } as const;

describe("readMeanings", () => {
  it("accepts numbers without brackets, and ignores words that weren't asked about", () => {
    const answer = "1 लालटेन = lantern | हाथ में लेकर चलने वाली बत्ती\n2 ने = - | बताता है कि काम किसने किया\n3 झट";
    expect(readMeanings(answer, ["लालटेन"], hindi)).toEqual([{ match: "lantern", text: "हाथ में लेकर चलने वाली बत्ती" }]);
  });

  it("reads matches and meanings, and leaves out a missing match", () => {
    const answer = "[1] लालटेन = lantern | हाथ की बत्ती\n[2] ने = - | काम करने वाला बताता है";
    expect(readMeanings(answer, ["लालटेन", "ने"], hindi)).toEqual([
      { match: "lantern", text: "हाथ की बत्ती" },
      { text: "काम करने वाला बताता है" },
    ]);
  });

  it("accepts a second = in place of the |", () => {
    expect(readMeanings("[1] घर = house = रहने की जगह", ["घर"], hindi)).toEqual([{ match: "house", text: "रहने की जगह" }]);
  });

  it("rejects an answer that misses a word, repeats the words as matches, or is in English", () => {
    const read = (answer: string, words: string[]) => () => readMeanings(answer, words, hindi);
    expect(read("[1] घर = house | रहने की जगह", ["घर", "पानी"])).toThrow(BadAnswerError);
    expect(read("[1] घर = घर | रहने की जगह", ["घर"])).toThrow(BadAnswerError);
    expect(read("[1] घर = house | a place to live", ["घर"])).toThrow(BadAnswerError);
  });
});

describe("definePrompt", () => {
  const book = { bookTitle: "Test", sourceLang: "en", lang: "hi", wordLang: "en" } as const;

  it("leaves out a translation that isn't there, and asks for no match in it", () => {
    const { system, user } = definePrompt({ ...book, sentences: [{ original: "She fell.", words: ["fell"] }] });
    expect(user).toContain("English: She fell.\nWords:\n[1] fell");
    expect(user).not.toMatch(/undefined|Hindi:/);
    expect(system).toContain("Hindi match: the Hindi word or short phrase that");
  });

  it("points to the translation when there is one", () => {
    const sentences = [{ original: "She fell.", translation: "वह गिर गई।", words: ["fell"] }];
    const { system, user } = definePrompt({ ...book, sentences });
    expect(user).toContain("English: She fell.\nHindi: वह गिर गई।\nWords:");
    expect(system).toContain("Hindi match: the word or short phrase in the Hindi sentence that");
  });
});
