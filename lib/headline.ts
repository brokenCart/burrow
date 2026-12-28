/** In letters. */
const SHORT = 30;
const LONG = 60;

/** Vowel signs are part of their letter. Counted apart, they would make half the languages look twice as long. */
const lettersIn = (text: string) => [...text.replace(/\p{M}/gu, "")].length;

/** The size of a card's headline: smaller beside a picture, and smaller the longer it is. */
export const headlineSize = (text: string, hasPicture: boolean): "poster" | "display" | "headline" => {
  const letters = lettersIn(text);
  return hasPicture || letters > LONG ? "headline" : letters > SHORT ? "display" : "poster";
};

/** Tamil letters and vowel signs differ too much for one number. Measured in the headline font, and rounded up. */
const TAMIL = new Map(
  Object.entries({
    "ௌ": 2.2,
    "ணஊஹ": 1.8,
    "ொஷஸஆ": 1.6,
    "ைோஅஞனள": 1.4,
    "வ": 1.2,
    "லயஇஉஐஒஓஙஜ": 1.1,
    "ெ": 0.9,
    "ாேர": 0.7,
    "ூ": 0.5,
    "ிு": 0.25,
  }).flatMap(([letters, width]) => [...letters].map((letter) => [letter, width] as const)),
);

const widthOf = (letter: string) => {
  if (/[\u0b80-\u0bff]/.test(letter)) return TAMIL.get(letter) ?? 0.95;
  if (/[\u0d00-\u0d7f]/.test(letter)) return /\p{Mc}/u.test(letter) ? 0.75 : 1.05;
  if (/\p{Mc}/u.test(letter)) return 0.4;
  if (/[\u0c00-\u0cff]/.test(letter)) return 1.05;
  return /[\u0900-\u0dff]/.test(letter) ? 0.75 : 0.6;
};

/** In Telugu and Kannada, a joined letter sits under the one before it and takes no room of its own. */
const JOINED = /(?<=[\u0c4d\u0ccd])[\u0c00-\u0cff]/g;

/** Roughly how wide the longest word is, in ems, so that the headline can be made small enough for it. */
export const longestWord = (text: string) =>
  Math.max(
    1,
    ...text
      .split(/[\s–—]+/)
      .map((word) => [...word.replace(JOINED, "")].reduce((sum, letter) => sum + (/\p{Mn}/u.test(letter) ? 0 : widthOf(letter)), 0)),
  );
