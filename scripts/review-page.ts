import type { Book, Card, Chapter, Translation } from "../lib/types";

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A plain page for checking the translation against the original. Not part of the app. */
export function reviewPage(input: {
  book: Book;
  chapter: Chapter;
  cards: Card[];
  translations: Translation[];
  lang: string;
}): string {
  const { book, chapter, cards, lang } = input;
  const translated = new Map(input.translations.map((t) => [t.sentenceId, t.text]));
  const image = (id: string, alt = "") => `<img src="images/${id}.jpg" alt="${escape(alt)}">`;

  const cardItems = cards.map(
    (card, index) => `<li>
      ${card.imageId ? image(card.imageId) : ""}
      <h3 lang="${lang}">${escape(card.headline)}</h3>
      <p lang="${lang}">${escape(card.body)}</p>
      <p class="id">Card ${index + 1}: <a href="#${card.sentenceIds[0]}">${card.sentenceIds[0]} to ${card.sentenceIds.at(-1)}</a></p>
    </li>`,
  );

  const rows = chapter.blocks.flatMap((block) =>
    block.type === "img"
      ? [`<tr><td colspan="3">${image(block.id, block.alt)}</td></tr>`]
      : block.sentences.map(
          (s, index) => `<tr id="${s.id}"${index === 0 ? ' class="first"' : ""}>
      <td class="id">${s.id.replace(`${chapter.id}-`, "")}</td>
      <td lang="${lang}">${escape(translated.get(s.id) ?? "(missing)")}</td>
      <td lang="${book.sourceLang}">${escape(s.text)}</td></tr>`,
        ),
  );

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Check: ${escape(chapter.title)}</title>
<style>
  body { font: 16px/1.5 system-ui, sans-serif; color: #161414; max-width: 1100px; margin: 2rem auto; padding: 0 1rem; }
  [lang=${lang}] { font-family: Eczar, "Noto Serif Devanagari", serif; font-size: 1.15rem; line-height: 1.75; }
  td[lang=en] { color: #5a5f63; }
  ol { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
  li { border: 1px solid #ccc; padding: 1rem; }
  h3 { margin: 0; font-size: 1.5rem !important; }
  img { max-height: 200px; max-width: 100%; }
  table { border-collapse: collapse; width: 100%; }
  td { vertical-align: top; padding: .35rem .75rem; width: 48%; }
  .first td { border-top: 1px solid #ccc; }
  .id { color: #5a5f63; font-size: .8rem; width: 4%; white-space: nowrap; }
  :target { background: #a9d2e6; }
</style>
<h1>${escape(book.title)}: ${escape(chapter.title)}</h1>
<h2>Cards</h2>
<ol>${cardItems.join("\n")}</ol>
<h2>Translation</h2>
<table>${rows.join("\n")}</table>
</html>
`;
}
