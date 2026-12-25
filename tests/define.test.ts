import { describe, expect, it } from "vitest";
import { BadAnswerError } from "@/lib/sarvam/chat";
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
