import { describe, expect, it } from "vitest";
import { splitSentences } from "@/lib/epub/sentences";

const split = (text: string, lang = "en") =>
  splitSentences(text, lang).map(([start, end]) => text.slice(start, end));

describe("splitSentences", () => {
  it("splits plain sentences", () => {
    expect(split("The door was locked. She sat down and cried.")).toEqual([
      "The door was locked.",
      "She sat down and cried.",
    ]);
  });

  it("does not split after abbreviations or initials", () => {
    expect(split("Then Mr. Rabbit met Dr. L. Carroll at noon. They had tea.")).toEqual([
      "Then Mr. Rabbit met Dr. L. Carroll at noon.",
      "They had tea.",
    ]);
  });

  it("keeps a quotation with the words that report it", () => {
    expect(split("‘How many miles have I fallen?’ she said aloud. ‘I must be getting near.’")).toEqual([
      "‘How many miles have I fallen?’ she said aloud.",
      "‘I must be getting near.’",
    ]);
  });

  it("does the same for double and straight quotation marks", () => {
    expect(split("“Where are you going?” he asked. She did not answer.")).toHaveLength(2);
    expect(split('"Where are you going?" he asked. She did not answer.')).toHaveLength(2);
  });

  it("does not cut a short line in two just after its quotation opens", () => {
    const text = "She heard the Rabbit say to itself, ‘Oh dear! Oh dear! I shall be late!’";
    expect(split(text)).toEqual([text]);
  });

  it("joins very short pieces to a neighbour", () => {
    expect(split("Well! That was a long way to fall.")).toEqual(["Well! That was a long way to fall."]);
  });

  it("splits long sentences at semicolons, but leaves short ones whole", () => {
    const long =
      "There were doors all round the hall, but they were all locked; and when Alice had been all the way down one side and up the other, trying every door, she walked sadly down the middle, wondering how she was ever to get out again.";
    expect(split(long)).toHaveLength(2);
    expect(split("It was late; she went home.")).toHaveLength(1);
  });

  it("cuts a sentence that would be too much to translate at once, and loses nothing", () => {
    for (const text of ["a ship, a sail and a rope, ".repeat(400).trim(), "word ".repeat(900).trim(), "क्षि".repeat(1500)]) {
      const parts = split(text, "en");
      expect(parts.length).toBeGreaterThan(1);
      expect(Math.max(...parts.map((part) => part.length))).toBeLessThanOrEqual(1000);
      expect(parts.join("").replace(/\s/g, "")).toBe(text.replace(/\s/g, ""));
      // Never between a letter and its vowel sign.
      expect(parts.every((part) => !/^\p{M}/u.test(part))).toBe(true);
    }
    expect(split("a ship, a sail and a rope, ".repeat(400))[0]).toMatch(/,$/);
  });

  it("splits Hindi at the danda", () => {
    expect(split("ऐलिस बहुत थक गई थी। वह वहीं बैठ गई।", "hi")).toHaveLength(2);
  });

  it("returns nothing for empty text", () => {
    expect(split("  ")).toEqual([]);
  });
});
