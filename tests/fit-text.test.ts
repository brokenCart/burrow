import { expect, it } from "vitest";
import { fitText, oneLine } from "@/lib/fit-text";

/** Every letter is half as wide as it is tall. */
const measure = (text: string, size: number) => [...new Intl.Segmenter().segment(text)].length * size * 0.5;
const sizes = { most: 100, least: 20, lineHeight: 1.2 };

it("takes the largest size at which the words are whole and the lines fit", () => {
  expect(fitText("Down the hole", { width: 200, height: 400 }, sizes, measure)).toEqual({
    lines: ["Down", "the", "hole"],
    size: 100,
    lineHeight: 120,
    height: 360,
  });
  const { size, lines, height } = fitText("Down the hole", { width: 200, height: 130 }, sizes, measure);
  expect(lines).toEqual(["Down the", "hole"]);
  expect([size, height <= 130]).toEqual([50, true]);
  expect(fitText("Wonderland", { width: 200, height: 400 }, sizes, measure)).toMatchObject({ size: 40, lines: ["Wonderland"] });
});

it("balances a headline, without using more lines", () => {
  const text = "a cat sat on the mat today ok";
  const plain = fitText(text, { width: 260, height: 100 }, { ...sizes, most: 20 }, measure);
  const even = fitText(text, { width: 260, height: 100 }, { ...sizes, most: 20, balance: true }, measure);
  expect(plain.lines).toEqual(["a cat sat on the mat today", "ok"]);
  expect(even.lines).toEqual(["a cat sat on the", "mat today ok"]);
});

it("never cuts a word that fits just to balance the lines", () => {
  const fit = (text: string) => fitText(text, { width: 200, height: 400 }, { ...sizes, most: 20, balance: true }, measure).lines;
  expect(fit("extraordinarily good day")).toEqual(["extraordinarily", "good day"]);
  expect(fit("she was extraordinarily small")).toEqual(["she was", "extraordinarily", "small"]);
});

it("cuts a word only when even the smallest size is too wide, with a hyphen, and never inside a letter", () => {
  const { size, lines } = fitText("किकिकिकिकिकि", { width: 40, height: 400 }, sizes, measure);
  expect([size, lines]).toEqual([20, ["किकिकि-", "किकिकि"]]);
  const long = fitText("so unbelievable it was", { width: 80, height: 400 }, { ...sizes, balance: true }, measure);
  expect(long.lines).toEqual(["so", "unbelie-", "vable it", "was"]);
});

it("shortens a long book title", () => {
  expect(oneLine("गोदान", 100, 20, measure)).toBe("गोदान");
  expect(oneLine("The Wonderful Wizard of Oz", 100, 20, measure)).toBe("The Wonde…");
  expect(fitText("", { width: 100, height: 100 }, sizes, measure).lines).toEqual([]);
});
