import { type Word, wordsIn } from "./words";

export type Side = "translation" | "original";

/** Every sentence on the page is a <span data-sentence data-side>. */
const SENTENCE = "[data-sentence]";
const sideOf = (element: HTMLElement) => element.dataset.side as Side;
const idOf = (element: HTMLElement) => element.dataset.sentence!;

const sentenceAround = (node: Node | null) =>
  (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(SENTENCE) ?? undefined;

const sentencesOn = (root: HTMLElement, side?: Side) =>
  [...root.querySelectorAll<HTMLElement>(SENTENCE)].filter((element) => !side || sideOf(element) === side);

const wordsOf = (sentence: HTMLElement) =>
  wordsIn(sentence.textContent ?? "", sentence.closest<HTMLElement>("[lang]")!.lang);

/**
 * The sentence at a height on the screen, where the reader has got to: the next one to start
 * there, or the one that is already running if the next is far below.
 */
export function sentenceAt(root: HTMLElement, top: number): string | undefined {
  const paragraph = [...root.querySelectorAll("section")].find((one) => one.getBoundingClientRect().bottom > top);
  if (!paragraph) return;
  let running: HTMLElement | undefined;
  // With both languages on the page, only one of them leads back here.
  for (const sentence of sentencesOn(paragraph).filter(({ id }) => id)) {
    const start = sentence.getClientRects()[0]?.top ?? 0;
    // Less than a line above still counts, because places are rounded.
    if (start >= top - 8) return idOf(start - top < innerHeight / 3 || !running ? sentence : running);
    running = sentence;
  }
  return running && idOf(running);
}

export type TappedWord = Word & { sentenceId: string; side: Side };

export const isSameWord = (one: TappedWord, other: TappedWord | undefined) =>
  one.sentenceId === other?.sentenceId && one.side === other.side && one.start === other.start;

/** The word under a tap, if the tap was on one and not beside it. */
export function wordAt(x: number, y: number): TappedWord | undefined {
  const sentence = sentenceAround(document.elementFromPoint(x, y));
  if (!sentence) return;
  const word = wordsOf(sentence).find(({ start, end }) =>
    [...rangeWithin(sentence, start, end).getClientRects()].some(
      (box) => x >= box.left - 2 && x <= box.right + 2 && y >= box.top && y <= box.bottom,
    ),
  );
  return word && { ...word, sentenceId: idOf(sentence), side: sideOf(sentence) };
}

/** A range covering some characters of an element, whose text may be split between nodes. */
function rangeWithin(element: Element, start: number, end: number): Range {
  const range = document.createRange();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let passed = 0;
  let started = false;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (!started && start < passed + node.length) {
      range.setStart(node, start - passed);
      started = true;
    }
    if (end <= passed + node.length) {
      range.setEnd(node, end - passed);
      break;
    }
    passed += node.length;
  }
  return range;
}

/** Some characters of one sentence. */
export type Part = { sentenceId: string; start: number; end: number };

export type Selected = { side: Side; parts: Part[] };

/** What the browser has selected. If it runs across both languages, the one the reader started in counts. */
export function browserSelection(root: HTMLElement): Selected | undefined {
  const selection = getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return;

  const touched = [...root.querySelectorAll<HTMLElement>(SENTENCE)].filter((element) => range.intersectsNode(element));
  const first = sentenceAround(selection.anchorNode) ?? touched[0];
  if (!first) return;
  const side = sideOf(first);
  const parts = touched
    .filter((element) => sideOf(element) === side)
    .flatMap((element): Part[] => {
      const before = document.createRange();
      before.selectNodeContents(element);
      const inside = before.cloneRange();
      if (range.compareBoundaryPoints(Range.START_TO_START, inside) > 0) inside.setStart(range.startContainer, range.startOffset);
      if (range.compareBoundaryPoints(Range.END_TO_END, inside) < 0) inside.setEnd(range.endContainer, range.endOffset);
      before.setEnd(inside.startContainer, inside.startOffset);
      const text = inside.toString();
      // Leaves out a sentence that the selection only just reaches the edge of.
      if (!text.trim()) return [];
      const start = before.toString().length + text.length - text.trimStart().length;
      return [{ sentenceId: idOf(element), start, end: start + text.trim().length }];
    });
  return parts.length ? { side, parts } : undefined;
}

/** A place on the page, measured from the corner of the root. */
export type Box = { left: number; top: number; right: number; bottom: number };

/** The ranges of text that some parts cover. */
export function rangesOf(root: HTMLElement, { side, parts }: Selected): Range[] {
  const elements = new Map(sentencesOn(root, side).map((element) => [idOf(element), element]));
  return parts.flatMap(({ sentenceId, start, end }) => {
    const element = elements.get(sentenceId);
    return element ? [rangeWithin(element, start, end)] : [];
  });
}

/** Boxes behind some text, one for each line, or more where the text is not side by side. */
export function linesBehind(root: HTMLElement, ranges: Range[]): Box[] {
  const page = root.getBoundingClientRect();
  const lines: Box[] = [];
  for (const range of ranges) {
    const parent = range.startContainer.parentElement;
    if (!parent) continue;
    const lineHeight = parseFloat(getComputedStyle(parent).lineHeight);
    for (const rect of range.getClientRects()) {
      if (rect.width === 0) continue;
      // Some fonts are taller than the line. The boxes of two lines must not touch.
      const height = Math.min(rect.height, lineHeight - 3);
      const middle = (rect.top + rect.bottom) / 2 - page.top;
      const box = {
        left: rect.left - page.left,
        right: rect.right - page.left,
        top: middle - height / 2,
        bottom: middle + height / 2,
      };
      const last = lines.at(-1);
      const sameLine = last && middle > last.top && middle < last.bottom;
      // The space between two words or sentences is not a gap.
      if (sameLine && box.left - last.right < 8) {
        last.right = Math.max(last.right, box.right);
        last.top = Math.min(last.top, box.top);
        last.bottom = Math.max(last.bottom, box.bottom);
      } else {
        lines.push(box);
      }
    }
  }
  return lines;
}

/** A word and where it is, for following a finger or the arrow keys. */
export type PlacedWord = TappedWord & { boxes: Box[]; /** How long its sentence is. */ sentenceLength: number };

/** Every word of one language or of both, in order. */
export function placedWords(root: HTMLElement, side?: Side): PlacedWord[] {
  const page = root.getBoundingClientRect();
  return sentencesOn(root, side).flatMap((element) =>
    wordsOf(element).map(({ text, start, end }) => ({
      text,
      side: sideOf(element),
      sentenceId: idOf(element),
      sentenceLength: element.textContent!.length,
      start,
      end,
      boxes: [...rangeWithin(element, start, end).getClientRects()].map((rect) => ({
        left: rect.left - page.left,
        right: rect.right - page.left,
        top: rect.top - page.top,
        bottom: rect.bottom - page.top,
      })),
    })),
  );
}

/** The number of the word nearest to a point: on the nearest line first, then along it. */
export function nearestWord(words: Pick<PlacedWord, "boxes">[], x: number, y: number): number {
  const away = (at: number, from: number, to: number) => Math.max(from - at, at - to, 0);
  let nearest = -1;
  let least = Infinity;
  words.forEach(({ boxes }, i) => {
    for (const box of boxes) {
      const distance = Math.abs((box.top + box.bottom) / 2 - y) * 1000 + away(x, box.left, box.right);
      if (distance < least) [nearest, least] = [i, distance];
    }
  });
  return nearest;
}

export type Arrow = "left" | "right" | "up" | "down";

/** Where an arrow key leads from a word: along the text, or to the closest word on the next line, in either language. */
export function wordToward<T extends Pick<PlacedWord, "boxes">>(words: T[], from: number, arrow: Arrow): T | undefined {
  if (arrow === "left" || arrow === "right") return words[from + (arrow === "left" ? -1 : 1)];
  const middle = ({ top, bottom }: Box) => (top + bottom) / 2;
  const box = arrow === "up" ? words[from]?.boxes[0] : words[from]?.boxes.at(-1);
  if (!box) return;
  const way = arrow === "up" ? -1 : 1;
  const beyond = words.flatMap((word) => {
    const boxes = word.boxes.filter((other) => (middle(other) - middle(box)) * way > (box.bottom - box.top) / 2);
    return boxes.length ? [{ word, boxes }] : [];
  });
  return beyond[nearestWord(beyond, (box.left + box.right) / 2, middle(box))]?.word;
}

/** Everything from one word to another, whichever comes first. */
export function partsBetween(words: (Part & Pick<PlacedWord, "sentenceLength">)[], one: number, other: number): Part[] {
  const parts: Part[] = [];
  let length = 0;
  for (const { sentenceId, sentenceLength, start, end } of words.slice(Math.min(one, other), Math.max(one, other) + 1)) {
    const last = parts.at(-1);
    if (last?.sentenceId === sentenceId) {
      last.end = end;
    } else {
      // Going on into the next sentence takes in the full stop and quotation marks between them.
      if (last) last.end = length;
      parts.push({ sentenceId, start: last ? 0 : start, end });
    }
    length = sentenceLength;
  }
  return parts;
}

const BAR_HEIGHT = 44;
/** Leaves room for the round end of a handle. */
const BAR_GAP = 18;

/**
 * Where the top of the bar goes, between the sticky header and the bottom of the
 * screen: above the selection, or below it if the header is in the way.
 */
export function barTop(selection: { top: number; bottom: number }, screen: { top: number; bottom: number }): number {
  const highest = screen.top + 8;
  const lowest = screen.bottom - BAR_HEIGHT - 16;
  const above = selection.top - BAR_HEIGHT - BAR_GAP;
  const wanted = above < highest ? selection.bottom + BAR_GAP : above;
  // A selection that fills the screen has the bar over it.
  return Math.max(highest, Math.min(wanted, lowest));
}
