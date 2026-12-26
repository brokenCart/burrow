import { describe, expect, it } from "vitest";
import { withHeading, withoutMarks } from "@/lib/heading";
import type { Chapter, Sentence } from "@/lib/types";

const chapter = (...sentences: Partial<Sentence>[]): Chapter => ({
  id: "c1", title: "One",
  blocks: [
    { type: "img", id: "c1-i1", src: "a.jpg" },
    { type: "p", id: "c1-p1", sentences: sentences.map((s, i) => ({ id: `c1-p1-s${i + 1}`, text: "", ...s })) },
    { type: "p", id: "c1-p2", sentences: [{ id: "c1-p2-s1", text: "**Loud** he said, in the city^(*)." }] },
  ],
});
const lines = ({ blocks }: Chapter) => blocks.map((b) => (b.type === "p" ? b.sentences : b.src));

describe("withHeading", () => {
  it("takes the asterisks off the first line only, and keeps it as the heading", () => {
    const before = chapter({ text: "** ஆடித்திருநாள்**" });
    const after = withHeading(before);
    expect(after.heading).toBe("ஆடித்திருநாள்");
    expect(lines(after)).toEqual(["a.jpg", [{ id: "c1-p1-s1", text: "ஆடித்திருநாள்" }], lines(before)[2]]);
    expect(withHeading(after)).toBe(after);
  });

  it("keeps the IDs of a heading of two sentences, and moves what is marked in it", () => {
    const after = withHeading(chapter({ text: "** Run! ", emphasis: [[0, 6]], breaks: [7] }, { text: "Now run! **" }));
    expect(lines(after)[1]).toEqual([
      { id: "c1-p1-s1", text: "Run! ", emphasis: [[0, 3]], breaks: [4] },
      { id: "c1-p1-s2", text: "Now run!" },
    ]);
  });

  it.each(["* * *", "** **", "****", "**Loud** he said.", "A note (*see below)", "Plain"])("leaves %s as it is", (text) => {
    const before = chapter({ text });
    expect(withHeading(before)).toBe(before);
  });
});

it("finds marked words inside a longer text", () => {
  expect(withoutMarks("**The Festival** It rained. ** ** (*see below)")).toBe("The Festival It rained. ** ** (*see below)");
});
