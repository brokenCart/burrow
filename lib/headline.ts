/** In characters. */
const SHORT = 30;
const LONG = 60;

/** The size of a card's headline: smaller beside a picture, and smaller the longer it is. */
export const headlineSize = (text: string, hasPicture: boolean): "poster" | "display" | "headline" =>
  hasPicture || text.length > LONG ? "headline" : text.length > SHORT ? "display" : "poster";

/** Tamil and Malayalam letters are about half as wide again as those of other scripts. */
const widthOf = (letter: string) => {
  if (/[\u0b80-\u0bff\u0d00-\u0d7f]/.test(letter)) return /\p{Mc}/u.test(letter) ? 0.75 : 1.05;
  if (/\p{Mc}/u.test(letter)) return 0.4;
  return /[\u0900-\u0dff]/.test(letter) ? 0.75 : 0.6;
};

/** Roughly how wide the longest word is, in ems, so that the headline can be made small enough for it. */
export const longestWord = (text: string) =>
  Math.max(
    1,
    ...text
      .split(/[\s–—]+/)
      .map((word) => [...word].reduce((sum, letter) => sum + (/\p{Mn}/u.test(letter) ? 0 : widthOf(letter)), 0)),
  );
