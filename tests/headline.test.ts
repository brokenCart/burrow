import { expect, it } from "vitest";
import { headlineSize, longestWord } from "@/lib/headline";

it("makes long headlines, and those beside a picture, smaller", () => {
  expect(headlineSize("हाय! मुझे देर हो जाएगी!", false)).toBe("poster");
  expect(headlineSize("x".repeat(45), false)).toBe("display");
  expect(headlineSize("x".repeat(80), false)).toBe("headline");
  expect(headlineSize("हाय!", true)).toBe("headline");
});

it("counts the letters that readers see, not the parts they are made of", () => {
  const tamil = "“இப்போதுவரை நான் எத்தனை மைல்கள்?”";
  expect(tamil.length).toBeGreaterThan(30);
  expect(headlineSize(tamil, false)).toBe("poster");
  expect(headlineSize("கொ".repeat(20), false)).toBe(headlineSize("x".repeat(20), false));
});

it("knows that Tamil words need more room than Hindi or English ones", () => {
  expect(longestWord("ஃபெரெட்டுகள்தான் என்பதைப்")).toBeGreaterThan(longestWord("ख़रगोश के पीछे"));
  expect(longestWord("a wonderful day")).toBeCloseTo(9 * 0.6);
  expect(longestWord("")).toBe(1);
});

it("leaves enough room for words as wide as they were measured on screen", () => {
  const measured = { "தொலைநோக்கியைப்": 12.17, "வௌவால்களைச்": 10.39, "சுருங்கிக்கொண்டிருக்கிறேன்": 16.34, "పడిపోయానో": 4.94, "ముడుచుకుపోతే": 6.26, "వెళ్ళిపోతానో": 4.78, "ಸಂಭಾಷಣೆಗಳಾಗಲಿ": 7.4 };
  for (const [word, ems] of Object.entries(measured)) expect(longestWord(word)).toBeGreaterThanOrEqual(ems);
});
