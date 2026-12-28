import type { ChapterResult } from "./db";
import { placeIn } from "./left-off";
import { sentencesOf } from "./make-chapter";
import type { Book } from "./types";

/** Where everything in one copy of a book is in another copy, which was read differently from the same file. */
export type Moves = {
  /** The new ID of a sentence. */
  sentence: (id: string) => string | undefined;
  /** The chapter that most of a chapter is in now. */
  chapter: (id: string) => string | undefined;
  /** The new ID of a card, which is named after its first sentence. */
  card: (id: string) => string | undefined;
  /** The new address of a card or a sentence. It is the chapter or the book if that is all that is left. */
  address: (href: string) => string;
  /** Of these chapters, the ones that are still read to the end. */
  finished: (chapterIds: string[]) => string[];
  /** What was made for a chapter, by the chapter it belongs to now. */
  result: (made: ChapterResult) => Map<string, ChapterResult>;
};

const chapterOf = (sentenceId: string) => sentenceId.slice(0, sentenceId.indexOf("-"));

/**
 * Finds each sentence of the old copy in the new one. Sentences that are there only once are sure
 * to be the same, and so are the ones next to them, as long as their words are too.
 */
function matchSentences(from: Book, to: Book): Map<string, string> {
  const [before, after] = [from, to].map((book) => book.chapters.flatMap(sentencesOf)) as [ReturnType<typeof sentencesOf>, ReturnType<typeof sentencesOf>];
  const onlyPlaces = (all: typeof before) => {
    const places = new Map<string, number>();
    all.forEach(({ text }, i) => places.set(text, places.has(text) ? -1 : i));
    return places;
  };
  const [oncePlaces, newPlaces] = [onlyPlaces(before), onlyPlaces(after)];
  const found = new Map<number, number>();
  const taken = new Set<number>();
  const match = (i: number, j: number) => {
    if (found.has(i) || taken.has(j) || !before[i] || before[i].text !== after[j]?.text) return false;
    found.set(i, j);
    taken.add(j);
    return true;
  };
  const sure = [...oncePlaces].flatMap(([text, i]) => {
    const j = newPlaces.get(text) ?? -1;
    return i >= 0 && j >= 0 && match(i, j) ? [[i, j] as const] : [];
  });
  for (const [i, j] of sure) {
    for (const step of [1, -1]) for (let n = step; match(i + n, j + n); n += step);
  }
  return new Map([...found].map(([i, j]) => [before[i]!.id, after[j]!.id]));
}

export function movesBetween(from: Book, to: Book): Moves {
  const sentences = matchSentences(from, to);
  const order = new Map(to.chapters.flatMap(sentencesOf).map(({ id }, i) => [id, i]));
  const blocks = (book: Book) => book.chapters.flatMap((chapter) => chapter.blocks.map((block) => ({ block, chapterId: chapter.id })));
  const sources = new Map(blocks(from).flatMap(({ block }) => (block.type === "img" ? [[block.id, block.src]] : [])));

  const homes = new Map<string, string>();
  for (const chapter of from.chapters) {
    const counts = new Map<string, number>();
    for (const { id } of sentencesOf(chapter)) {
      const moved = sentences.get(id);
      if (moved) counts.set(chapterOf(moved), (counts.get(chapterOf(moved)) ?? 0) + 1);
    }
    const [most] = [...counts].sort(([, a], [, b]) => b - a);
    if (most) homes.set(chapter.id, most[0]);
  }

  const sentence = (id: string) => sentences.get(id);
  const card = (id: string) => {
    const moved = sentence(id.replace(/-card$/, ""));
    return moved && `${moved}-card`;
  };
  return {
    sentence,
    chapter: (id) => homes.get(id),
    card,
    address(href) {
      const root = `/book/${to.id}`;
      const at = placeIn(href);
      if (!at) return root;
      const ids = href.match(/c\d+-p\d+-s\d+/g) ?? [];
      const chapterId = ids.length ? chapterOf(sentence(ids.at(-1)!) ?? "") : homes.get(at.chapterId);
      if (!chapterId) return homes.has(at.chapterId) ? `${root}/${homes.get(at.chapterId)}` : root;
      if (!ids.every((id) => sentence(id))) return `${root}/${chapterId}`;
      return href
        .replace(/c\d+-p\d+-s\d+/g, (id) => sentence(id)!)
        .replace(`${root}/${at.chapterId}`, `${root}/${chapterId}`);
    },
    finished(chapterIds) {
      const read = new Set(
        from.chapters.filter(({ id }) => chapterIds.includes(id)).flatMap(sentencesOf).flatMap(({ id }) => sentence(id) ?? []),
      );
      // A chapter that has gained a lot of text isn't finished any more.
      const isRead = (all: { id: string }[]) => all.length > 0 && all.filter(({ id }) => read.has(id)).length >= 0.9 * all.length;
      return to.chapters.filter((chapter) => isRead(sentencesOf(chapter))).map(({ id }) => id);
    },
    result({ translations, cards }) {
      const results = new Map<string, ChapterResult>();
      const at = (chapterId: string) => {
        if (!results.has(chapterId)) results.set(chapterId, { translations: [], cards: [] });
        return results.get(chapterId)!;
      };
      for (const translation of translations) {
        const id = sentence(translation.sentenceId);
        if (id) at(chapterOf(id)).translations.push({ ...translation, sentenceId: id });
      }
      for (const { imageId, ...made } of cards) {
        const ids = made.sentenceIds.map(sentence);
        const [first] = ids;
        // Only a card whose passage is still in one piece, and in one chapter.
        const isWhole = ids.every((id, i) => id && chapterOf(id) === chapterOf(first!) && order.get(id) === order.get(first!)! + i);
        if (!first || !isWhole) continue;
        const chapterId = chapterOf(first);
        const image = imageId && blocks(to).find(({ block, chapterId: other }) => other === chapterId && block.type === "img" && block.src === sources.get(imageId));
        at(chapterId).cards.push({
          ...made, id: `${first}-card`, chapterId, sentenceIds: ids as string[], ...(image ? { imageId: image.block.id } : {}),
        });
      }
      return results;
    },
  };
}
