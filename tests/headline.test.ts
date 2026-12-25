import { expect, it } from "vitest";
import { headlineSize, longestWord } from "@/lib/headline";

it("makes long headlines, and those beside a picture, smaller", () => {
  expect(headlineSize("हाय! मुझे देर हो जाएगी!", false)).toBe("poster");
  expect(headlineSize("x".repeat(45), false)).toBe("display");
  expect(headlineSize("x".repeat(80), false)).toBe("headline");
  expect(headlineSize("हाय!", true)).toBe("headline");
});

it("knows that Tamil words need more room than Hindi or English ones", () => {
  expect(longestWord("ஃபெரெட்டுகள்தான் என்பதைப்")).toBeGreaterThan(longestWord("ख़रगोश के पीछे"));
  expect(longestWord("a wonderful day")).toBeCloseTo(9 * 0.6);
  expect(longestWord("")).toBe(1);
});
