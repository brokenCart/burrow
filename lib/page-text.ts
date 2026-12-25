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
  /** Where the bar of buttons goes, measured from the corner of the root. */
  barAt: { middle: number; top: number };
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

const BAR_HEIGHT = 44;

/**
 * Where the top of the bar goes on the screen, between the sticky header and the
 * bottom edge. Above the selection for a mouse, or below it if the header is in the
 * way. Below it for a finger, because phones put their own menu above and drag
 * handles underneath.
 */
export function barTop(
  selection: { top: number; bottom: number },
  screen: { top: number; bottom: number },
  touch: boolean,
): number {
  const highest = screen.top + 8;
  const lowest = screen.bottom - BAR_HEIGHT - 16;
  const above = selection.top - BAR_HEIGHT - 12;
  const below = selection.bottom + (touch ? 32 : 12);
  const wanted = touch || above < highest ? below : above;
  // A selection that fills the screen has the bar over it.
  return Math.max(highest, Math.min(wanted, lowest));
}

function barPosition(range: Range, root: HTMLElement) {
  const page = root.getBoundingClientRect();
  const boxes = [...range.getClientRects()].filter((box) => box.width > 0);
  const first = boxes[0] ?? range.getBoundingClientRect();
  const last = boxes.at(-1) ?? first;
  const touch = matchMedia("(pointer: coarse)").matches;
  const header = root.previousElementSibling?.getBoundingClientRect().bottom ?? 0;
  const top = barTop({ top: first.top, bottom: last.bottom }, { top: header, bottom: innerHeight }, touch);
  // Lined up with the end of the selection that it is next to.
  const near = top < first.top ? first : last;
  return { middle: (near.left + near.right) / 2 - page.left, top: top - page.top };
}
