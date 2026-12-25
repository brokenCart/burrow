import { type Word, wordsIn } from "./words";

/** Which language of the page something is in. */
export type Side = "translation" | "original";

/** Every sentence on the page is a <span data-sentence data-side>. */
const SENTENCE = "[data-sentence]";
const sideOf = (element: HTMLElement) => element.dataset.side as Side;
const idOf = (element: HTMLElement) => element.dataset.sentence!;

const sentenceAround = (node: Node | null) =>
  (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(SENTENCE) ?? undefined;

function caretAt(x: number, y: number): { node: Node; offset: number } | undefined {
  if (document.caretPositionFromPoint) {
    const caret = document.caretPositionFromPoint(x, y);
    return caret ? { node: caret.offsetNode, offset: caret.offset } : undefined;
  }
  // Safari before version 26.
  const range = document.caretRangeFromPoint?.(x, y);
  return range ? { node: range.startContainer, offset: range.startOffset } : undefined;
}

export type TappedWord = Word & { sentenceId: string; side: Side };

/** The word under a tap, if the tap was on one and not beside it. */
export function wordAt(x: number, y: number): TappedWord | undefined {
  const caret = caretAt(x, y);
  const sentence = caret && sentenceAround(caret.node);
  if (!sentence || !(caret.node instanceof Text)) return;

  const before = document.createRange();
  before.setStart(sentence, 0);
  before.setEnd(caret.node, caret.offset);
  const at = before.toString().length;

  // The caret lands on the nearest gap between letters, so it may be at either end of the word.
  const lang = sentence.closest<HTMLElement>("[lang]")!.lang;
  const word = wordsIn(sentence.textContent ?? "", lang)
    .filter((w) => w.start <= at && at <= w.end)
    .find((w) => {
      const boxes = [...rangeWithin(sentence, w.start, w.end).getClientRects()];
      return boxes.some((box) => x >= box.left - 2 && x <= box.right + 2 && y >= box.top && y <= box.bottom);
    });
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

export type SelectedText = {
  side: Side;
  sentenceIds: string[];
  text: string;
  /** Where to put the bar of buttons, measured from the corner of the root. */
  barAt: { left: number; top: number };
};

/** What the reader has selected. If it runs across both languages, the one they started in counts. */
export function selectedText(root: HTMLElement): SelectedText | undefined {
  const selection = getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  const text = selection.toString().trim();
  if (!text || !root.contains(range.commonAncestorContainer)) return;

  const touched = [...root.querySelectorAll<HTMLElement>(SENTENCE)].filter((element) => {
    if (!range.intersectsNode(element)) return false;
    // Leaves out a sentence that the selection only just reaches the edge of.
    const part = document.createRange();
    part.selectNodeContents(element);
    if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) part.setStart(range.startContainer, range.startOffset);
    if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) part.setEnd(range.endContainer, range.endOffset);
    return part.toString().trim() !== "";
  });
  const first = sentenceAround(selection.anchorNode) ?? touched[0];
  if (!first || touched.length === 0) return;
  const side = sideOf(first);
  const sentenceIds = touched.filter((element) => sideOf(element) === side).map(idOf);
  return { side, sentenceIds, text, barAt: barPosition(range, root) };
}

/** Close enough to center it; the labels differ by language. */
const BAR_WIDTH = 200;
const GUTTER = 24;

/**
 * Above the selection for a mouse. Below it for a finger, because phones put their
 * own menu above and drag handles underneath.
 */
function barPosition(range: Range, root: HTMLElement) {
  const page = root.getBoundingClientRect();
  const boxes = [...range.getClientRects()].filter((box) => box.width > 0);
  const touch = matchMedia("(pointer: coarse)").matches;
  const box = (touch ? boxes.at(-1) : boxes[0]) ?? range.getBoundingClientRect();
  const middle = (box.left + box.right) / 2 - page.left;
  return {
    left: Math.max(GUTTER, Math.min(middle - BAR_WIDTH / 2, page.width - GUTTER - BAR_WIDTH)),
    top: (touch ? box.bottom + 32 : box.top - 56) - page.top,
  };
}
