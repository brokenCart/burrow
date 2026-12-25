import type { Card, Chapter, Sentence } from "./types";

const SENTENCES_PER_SCENE = 10;

/**
 * Cuts a batch into scenes of roughly equal length, at paragraph breaks. The
 * model used to choose, but it kept picking the first few paragraphs.
 */
export function cutScenes(sentences: Sentence[]): Sentence[][] {
  const count = Math.min(4, Math.max(1, Math.round(sentences.length / SENTENCES_PER_SCENE)));
  const every = sentences.map((_, index) => index).slice(1);
  const paragraphs = every.filter((index) => sentences[index]!.id.endsWith("-s1"));
  const breaks = paragraphs.length >= count - 1 ? paragraphs : every;

  const cuts = new Set<number>();
  for (let n = 1; n < count; n++) {
    const ideal = (n * sentences.length) / count;
    cuts.add(breaks.reduce((a, b) => (Math.abs(b - ideal) < Math.abs(a - ideal) ? b : a)));
  }
  const edges = [0, ...[...cuts].sort((a, b) => a - b), sentences.length];
  return edges.slice(1).map((end, index) => sentences.slice(edges[index], end));
}

/**
 * Gives each illustration to the card whose passage it belongs to. An image
 * usually follows the paragraph it illustrates, so that paragraph decides.
 * Each image is used once, and each card gets at most one.
 */
export function pickImages(chapter: Chapter, cards: Card[]): Card[] {
  const imageFor = new Map<string, string>();

  chapter.blocks.forEach((block, index) => {
    if (block.type !== "img") return;
    const before = chapter.blocks.slice(0, index).findLast((b) => b.type === "p");
    const after = chapter.blocks.slice(index).find((b) => b.type === "p");

    for (const paragraph of [before, after]) {
      if (!paragraph) continue;
      // The end of the paragraph is closest to an image below it, and the start to one above.
      const ids = paragraph.sentences.map((s) => s.id);
      if (paragraph === before) ids.reverse();
      const card = ids
        .map((id) => cards.find((c) => c.sentenceIds.includes(id)))
        .find((c) => c && !imageFor.has(c.id));
      if (card) {
        imageFor.set(card.id, block.id);
        return;
      }
    }
  });

  return cards.map((card) => {
    const imageId = imageFor.get(card.id);
    return imageId ? { ...card, imageId } : card;
  });
}

/**
 * The short lines that characters say or think, copied exactly from a translated
 * scene. Very short ones are left out, since they are mostly labels: “DRINK ME”.
 */
export function spokenLines(text: string): string[] {
  const lines = new Set<string>();
  for (const [, quote] of text.matchAll(/“([^“”]+)”/g)) {
    const sentences = quote!.match(/[^.!?।]+[.!?।,—]*/g) ?? [];
    for (const line of [quote!, ...sentences]) {
      const tidy = line.trim().replace(/[,—।\s]+$/, "");
      const words = tidy.split(/\s+/).length;
      if (words >= 4 && words <= 12) lines.add(tidy);
    }
  }
  return [...lines];
}
