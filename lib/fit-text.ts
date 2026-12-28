/** Gives the width of a text at a size, in pixels. */
export type Measure = (text: string, size: number) => number;

export type Fitted = { lines: string[]; size: number; lineHeight: number; height: number };

const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean);
const letters = (text: string) => [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment);

/** Cuts a text into lines no wider than the space. Only a word that is wider than that by itself is cut, with a hyphen. */
function wrap(text: string, width: number, widthOf: (text: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of wordsIn(text)) {
    const longer = line ? `${line} ${word}` : word;
    if (widthOf(longer) <= width) {
      line = longer;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const letter of widthOf(word) <= width ? [word] : letters(word)) {
      // The line needs room for the hyphen too.
      if (line && widthOf(`${line}${letter}-`) > width) {
        lines.push(`${line}-`);
        line = "";
      }
      line += letter;
    }
  }
  return line ? [...lines, line] : lines;
}

/** The narrowest lines that are still as few, so that the last one isn't a single word. */
function balanced(text: string, width: number, widthOf: (text: string) => number): string[] {
  const best = wrap(text, width, widthOf);
  // No narrower than the longest word. Cutting it would not always add a line, so counting them doesn't notice.
  const longest = Math.max(0, ...wordsIn(text).map(widthOf));
  let [low, high] = [Math.max(width / 2, Math.min(longest, width)), width];
  while (high - low > 4) {
    const middle = (low + high) / 2;
    if (wrap(text, middle, widthOf).length > best.length) low = middle;
    else high = middle;
  }
  return wrap(text, high, widthOf);
}

/** The largest size between two at which a text fits a space with its words whole, or else the smallest. */
export function fitText(
  text: string,
  space: { width: number; height: number },
  sizes: { most: number; least: number; lineHeight: number; balance?: boolean },
  measure: Measure,
): Fitted {
  for (let size = sizes.most; ; size -= 2) {
    const smallest = size - 2 < sizes.least;
    const widthOf = (part: string) => measure(part, size);
    const lines = (sizes.balance ? balanced : wrap)(text, space.width, widthOf);
    const lineHeight = Math.round(size * sizes.lineHeight);
    const height = lines.length * lineHeight;
    const whole = wordsIn(text).every((word) => widthOf(word) <= space.width);
    if (smallest || (whole && height <= space.height)) return { lines, size, lineHeight, height };
  }
}

/** One line, cut short with an ellipsis if it is too wide. */
export function oneLine(text: string, width: number, size: number, measure: Measure): string {
  if (measure(text, size) <= width) return text;
  const kept = letters(text);
  while (kept.length > 1 && measure(`${kept.join("").trimEnd()}…`, size) > width) kept.pop();
  return `${kept.join("").trimEnd()}…`;
}
