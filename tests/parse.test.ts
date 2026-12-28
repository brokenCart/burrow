import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import JSZip from "jszip";
import { beforeAll, describe, expect, it } from "vitest";
import { bookLanguage } from "@/lib/epub/language";
import { namesOfChapters } from "@/lib/chapter-names";
import { MissingTextError, type ParsedEpub, parseEpub } from "@/lib/epub/parse";
import { fixSlips } from "@/lib/epub/slips";
import type { Block, Chapter } from "@/lib/types";

const dom = new (new JSDOM().window.DOMParser)();

const text = (chapter: Chapter) =>
  chapter.blocks.map((b) => (b.type === "p" ? b.sentences.map((s) => s.text).join(" ") : `[${b.src}]`));

async function makeEpub(pages: Record<string, string>, spine = Object.keys(pages), language = "<dc:language>en</dc:language>") {
  const zip = new JSZip();
  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>`,
  );
  zip.file(
    "OPS/book.opf",
    `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Test</dc:title>${language}</metadata><manifest>${Object.keys(pages)
      .map((name) => `<item id="${name}" href="text/${name}.xhtml" media-type="application/xhtml+xml"/>`)
      .join("")}</manifest><spine>${spine.map((name) => `<itemref idref="${name}"/>`).join("")}</spine></package>`,
  );
  for (const [name, body] of Object.entries(pages)) zip.file(`OPS/text/${name}.xhtml`, body);
  return zip.generateAsync({ type: "uint8array" });
}

/** Adds contents that link to whole pages. */
async function withContents(data: Uint8Array, labels: Record<string, string>) {
  const zip = await JSZip.loadAsync(data);
  const opf = await zip.file("OPS/book.opf")!.async("string");
  const item = `<item id="n" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`;
  const links = Object.entries(labels).map(([name, label]) => `<li><a href="text/${name}.xhtml">${label}</a></li>`).join("");
  zip.file("OPS/book.opf", opf.replace("<manifest>", `<manifest>${item}`)).file("OPS/nav.xhtml", page(`<nav epub:type="toc"><ol>${links}</ol></nav>`));
  return zip.generateAsync({ type: "uint8array" });
}

const page = (body: string, head = "<title>t</title>") =>
  `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head>${head}</head><body>${body}</body></html>`;

describe("Alice", () => {
  let epub: ParsedEpub;
  let first: Chapter;
  beforeAll(async () => {
    epub = await parseEpub(await readFile("books/alice.epub"), "alice", dom);
    first = epub.book.chapters[0]!;
  });

  it("reads the details and the 12 chapters, without the front matter", () => {
    expect(epub.book).toMatchObject({
      title: "Alice’s Adventures in Wonderland",
      author: "Lewis Carroll",
      sourceLang: "en",
    });
    expect(epub.book.chapters.map((c) => c.title)).toHaveLength(12);
    expect(first.title).toBe("Down the Rabbit-Hole");
  });

  it("joins the drop cap, and leaves out the chapter label and ornaments", () => {
    const all = text(first);
    expect(all[0]).toMatch(/^Alice was beginning to get very tired/);
    expect(all.join(" ")).not.toMatch(/Chapter 1|\*/);
  });

  it("keeps images where they are in the text", () => {
    const images = first.blocks.flatMap((b, i) => (b.type === "img" ? [[i, b.src]] : []));
    expect(images).toEqual([
      [3, "OEBPS/images/Illustration-02.jpg"],
      [14, "OEBPS/images/Illustration-03.jpg"],
      [17, "OEBPS/images/Illustration-04.jpg"],
    ]);
  });

  it("can read those images", async () => {
    const bytes = await epub.readImage("OEBPS/images/Illustration-02.jpg");
    expect([...bytes.slice(0, 2)]).toEqual([0xff, 0xd8]); // JPEG
  });

  it("records which words are emphasised", () => {
    const block = first.blocks[2] as Extract<Block, { type: "p" }>;
    const emphasised = block.sentences.flatMap((s) => (s.emphasis ?? []).map(([a, b]) => s.text.slice(a, b)));
    expect(emphasised).toEqual(["very", "very", "took a watch out of its waistcoat-pocket"]);
  });

  it("gives every sentence in the book its own ID", () => {
    const ids = epub.book.chapters.flatMap((c) =>
      c.blocks.flatMap((b) => (b.type === "p" ? b.sentences.map((s) => s.id) : [])),
    );
    expect(ids[0]).toBe("c1-p1-s1");
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("other EPUBs", () => {
  it("copes with self-closing tags that the HTML parser would leave open", async () => {
    const data = await makeEpub({
      a: page(`<h1><a id="x"/>One</h1><p><span class="n"/>Some text here.</p>`, "<title/>"),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(book.chapters[0]!.title).toBe("One");
    expect(text(book.chapters[0]!)).toEqual(["Some text here."]);
  });

  it("closes every kind of tag, so that an empty one doesn't swallow the chapter", async () => {
    const data = await makeEpub({
      a: page(`<h1>One</h1><section/><p>Before.</p><iframe src="ad.html"/><p>After<br/>it.</p><h3/><hr/><p>The end.</p>`),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(text(book.chapters[0]!)).toEqual(["Before.", "After it.", "The end."]);
  });

  it("opens a book with links that make no sense", async () => {
    const data = await makeEpub({
      a: page(`<h1>One</h1><p>Before.</p><img src="50%.png"/><img src="//[broken"/><p><a href="b.xhtml#100%">After.</a> And on it goes.</p>`),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(text(book.chapters[0]!)).toEqual(["Before.", "[OPS/text/50%.png]", "After. And on it goes."]);
  });

  it("finds files whose own names have the codes of a link in them", async () => {
    const zip = await JSZip.loadAsync(await makeEpub({ "a%20b": page(`<h1>One</h1><p>Some text.</p><img src="c%20d.png"/>`) }));
    zip.file("OPS/text/c%20d.png", "picture");
    const { book, readImage } = await parseEpub(await zip.generateAsync({ type: "uint8array" }), "b", dom);
    expect(text(book.chapters[0]!)).toEqual(["Some text.", "[OPS/text/c d.png]"]);
    expect(await readImage("OPS/text/c d.png")).toHaveLength(7);
  });

  describe("with locked files", () => {
    const lock = async (uri: string, algorithm: string) => {
      const zip = await JSZip.loadAsync(await makeEpub({ a: page("<h1>One</h1><p>Some text.</p>") }));
      zip.file(
        "META-INF/encryption.xml",
        `<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:enc="http://www.w3.org/2001/04/xmlenc#"><enc:EncryptedData>
        <enc:EncryptionMethod Algorithm="${algorithm}"/><enc:CipherData><enc:CipherReference URI="${uri}"/></enc:CipherData></enc:EncryptedData></encryption>`,
      );
      return parseEpub(await zip.generateAsync({ type: "uint8array" }), "b", dom);
    };

    it("refuses a book that is copy-protected", () =>
      expect(lock("OPS/text/a.xhtml", "http://www.w3.org/2001/04/xmlenc#aes128-cbc")).rejects.toThrow("copy-protected"));
    it("opens one whose fonts are scrambled, or a picture locked", async () => {
      expect((await lock("OPS/f.otf", "http://www.idpf.org/2008/embedding")).book.chapters).toHaveLength(1);
      expect((await lock("OPS/p.png", "http://www.w3.org/2001/04/xmlenc#aes128-cbc")).book.chapters).toHaveLength(1);
    });
  });

  it("leaves out the pages and links that Wikisource puts around a book", async () => {
    const data = await makeEpub({
      title: page(`<h2>Test</h2><h3>A Writer</h3><img src="images/Wikisource-logo.svg.png"/><h6>Exported from Wikisource</h6>`),
      a: page(`<span style="display:none">Layout 2</span><table><tr><td><a href="b.xhtml">Next</a> →</td></tr></table><h2>One</h2><p>Some text.</p>`),
      b: page(`<table class="headertemplate"><tr><td>Test</td></tr></table><h2>Two</h2><p>More text.</p><table><tr><td>Tea</td><td>5</td></tr></table>`),
      about: page("<h1>About this digital edition</h1><p>It is free.</p>", "<title>MediaWiki:Wsexport_about</title>"),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(book.chapters.map((chapter) => [chapter.title, ...text(chapter)])).toEqual([["One", "Some text."], ["Two", "More text.", "Tea", "5"]]);
  });

  it("does not take a title page for the first chapter", async () => {
    const language = "<dc:language>en</dc:language><dc:creator>Mary Shelley</dc:creator>";
    const first = async (body: string) =>
      (await parseEpub(await makeEpub({ a: page(body), b: page("<h2>Letter 1</h2><p>To my sister.</p>") }, undefined, language), "b", dom)).book.chapters[0]!.title;
    expect(await first("<h1>Frankenstein;</h1><h2>or, the Modern Prometheus</h2><p>by Mary Wollstonecraft (Godwin) Shelley</p>")).toBe("Letter 1");
    expect(await first("<h2>by Mary Shelley</h2><p>A collection of prose translations</p>")).toBe("Letter 1");
    expect(await first("<h1>Test</h1><p>Song Offerings</p><h2>by Mary Shelley</h2><p>A collection of prose translations.</p>")).toBe("Letter 1");
    expect(await first("<h2>Preface</h2><p>By the river,</p><p>I wrote this.</p>")).toBe("Preface");
  });

  it("takes the book's own title off the names of its chapters", async () => {
    const data = await makeEpub({ a: page("<h2>Test/The Road\u200E</h2><p>It rained.</p>") });
    expect((await parseEpub(data, "b", dom)).book.chapters[0]!.title).toBe("The Road");
  });

  it("keeps a picture's caption out of the heading around it", async () => {
    const data = await makeEpub({ a: page(`<h2><span class="caption">He rode a black horse.</span><br/>CHAPTER III</h2><p>Not all.</p>`) });
    expect((await parseEpub(data, "b", dom)).book.chapters[0]!.title).toBe("CHAPTER III");
  });

  it("reads a heading on two lines as two parts", async () => {
    const data = await makeEpub({ a: page("<h2>CHAPTER I<br/>DOWN THE ROAD</h2><p>It rained.</p>") });
    expect((await parseEpub(data, "b", dom)).book.chapters[0]!.title).toBe("CHAPTER I DOWN THE ROAD");
  });

  it("leaves out page numbers, soft hyphens and the names of drawings", async () => {
    const data = await makeEpub({
      a: page(`<h1>One</h1><p>The war <span epub:type="pagebreak" id="p12">12</span>began in <span class="pagenum"><a id="p13">[Pg 13]</a></span>an extra\u00ADordi&#173;nary spring.</p>
        <svg><title>A rule</title><desc>A line</desc></svg><p>In <span class="year">1914</span> it <span class="pagebreak">really began</span>.</p>`),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(text(book.chapters[0]!)).toEqual(["The war began in an extraordinary spring.", "In 1914 it really began."]);
  });

  it("follows the spine's order and skips pages without a chapter", async () => {
    const data = await makeEpub(
      { a: page("<h2>First</h2><p>Text one.</p>"), cover: page(`<img src="c.jpg"/>`), b: page("<h2>Second</h2><p>Text two.</p>") },
      ["cover", "b", "a"],
    );
    const { book } = await parseEpub(data, "b", dom);
    expect(book.chapters.map((c) => [c.id, c.title])).toEqual([["c1", "Second"], ["c2", "First"]]);
  });

  it("splits a paragraph around an image inside it, and resolves its path", async () => {
    const data = await makeEpub({
      a: page(`<h1>One</h1><p>Before the picture. <img src="../img/a%20b.png" alt="A cat"/> After the picture.</p>`),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(text(book.chapters[0]!)).toEqual(["Before the picture.", "[OPS/img/a b.png]", "After the picture."]);
  });

  it("gives each page its own chapter when the book has no headings at all", async () => {
    const data = await makeEpub({ a: page("<p>First page.</p>"), b: page("<p>Second page.</p>") });
    const { book } = await parseEpub(data, "b", dom);
    expect(book.chapters.map((c) => [c.id, c.title])).toEqual([["c1", ""], ["c2", ""]]);
  });

  it("leaves out Project Gutenberg's notices and the list of chapters", async () => {
    const data = await makeEpub({
      a: page(
        `<header class="pg-boilerplate" id="pg-header"><h2>The Project Gutenberg eBook</h2><p>You may copy it.</p></header>
        <h1>Test</h1><p>For my wife.</p><h2>Contents</h2><table><tr><td><a href="b.xhtml">Chapter I. The Storm</a></td></tr></table>`,
      ),
      b: page(`<h2>Chapter I</h2><p>It rained. <a href="c.xhtml">1</a></p>`),
      c: page(`<footer id="pg-footer"><h2>The full licence</h2><p>Section 1.</p></footer>`),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(book.chapters.map((c) => c.title)).toEqual(["Chapter I"]);
  });

  it("splits pages that hold several chapters, using the list of chapters in the book", async () => {
    const long = "This goes on for long enough to be a real paragraph, and not only a label above a heading.";
    const data = await makeEpub({
      a: page(
        `<h2>Introduction</h2><p>Welcome.</p><h2>LIST OF CHAPTERS.</h2><p><a href="#one">CHAPTER I</a>.—The Storm.<br/>
        <a href="b.xhtml#two">CHAPTER II</a>.—The Calm. 14<br/><a href="b.xhtml#three">CHAPTER III</a>.—Home.</p>
        <div><a id="one"/><img src="1.png" alt="Chapter I"/><p>It rained.</p></div>`,
      ),
      // No headings at all, and the end of chapter 1 at the top.
      b: page(`<p>${long}</p><a id="two"/><p>It stopped.</p><a id="three"/><p>We left.</p>`),
      c: page(`<p>We arrived.</p><h2>Transcriber's Notes:</h2><p>Spelling fixed.</p>`),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(book.chapters.map((c) => [c.title, ...text(c)])).toEqual([
      ["Introduction", "Welcome."],
      ["CHAPTER I.—The Storm", "[OPS/text/1.png]", "It rained.", long],
      ["CHAPTER II.—The Calm", "It stopped."],
      ["CHAPTER III.—Home", "We left.", "We arrived."],
    ]);
  });

  it("splits at the entries of the EPUB's own contents, but not at sections inside a chapter", async () => {
    const zip = await JSZip.loadAsync(
      await makeEpub({ a: page(`<p id="x">First.</p><h2 id="y">Two</h2><p>Second.</p><p id="s">More.</p>`), z: page("<p>End.</p>") }),
    );
    const contents = {
      nav: [
        `<item id="n" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
        page(`<nav epub:type="toc"><ol><li><a href="text/a.xhtml#x">One</a></li><li><a href="text/a.xhtml#y">2</a><ol><li><a href="text/a.xhtml#s">Section</a></li></ol></li></ol></nav>`),
      ],
      ncx: [
        `<item id="n" href="nav.xhtml" media-type="application/x-dtbncx+xml"/>`,
        `<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/"><navMap><navPoint><navLabel><text>One</text></navLabel><content src="text/a.xhtml#x"/></navPoint><navPoint><navLabel><text>2</text></navLabel><content src="text/a.xhtml#y"/><navPoint><navLabel><text>Section</text></navLabel><content src="text/a.xhtml#s"/></navPoint></navPoint></navMap></ncx>`,
      ],
    };
    const opf = await zip.file("OPS/book.opf")!.async("string");
    for (const [item, file] of Object.values(contents)) {
      zip.file("OPS/nav.xhtml", file!).file("OPS/book.opf", opf.replace("<manifest>", `<manifest>${item}`));
      const { book } = await parseEpub(await zip.generateAsync({ type: "uint8array" }), "b", dom);
      expect(book.chapters.map((c) => [c.title, ...text(c)])).toEqual([["One", "First."], ["Two", "Second.", "More.", "End."]]);
    }
  });

  it("uses the chapter's own heading when the book's title is above it", async () => {
    const data = await makeEpub({
      a: page("<h2>Test</h2><h2>The Storm</h2><p>It rained.</p>"),
      b: page("<h2>The Calm</h2><h3>I</h3><p>It stopped.</p>"),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(book.chapters.map((c) => c.title)).toEqual(["The Storm", "The Calm"]);
    expect(text(book.chapters[0]!)).toEqual(["It rained."]);
  });

  it("joins a title that is printed again after a poem, and leaves out the title page", async () => {
    const long = `${"The wolves talked for a long time. ".repeat(40)}Then they slept.`;
    const data = await makeEpub({
      a: page("<h1>Test</h1><p>Copyright 1894.</p>"),
      b: page("<h2>TEST</h2><p>A song of the night.</p>"),
      c: page("<h2>The Wolf</h2><p>It was warm.</p>"),
      d: page(`<h2>"The Seal!"</h2><p>Oh hush thee.</p><img src="s.png"/>`),
      e: page(`<h2>THE SEAL</h2><p>${long}</p>`),
      // Too much text to be only an opening, so these stay two chapters.
      f: page("<h2>The Seal</h2><p>He was born.</p>"),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(book.chapters.map((c) => [c.id, c.title, ...text(c)])).toEqual([
      ["c1", "The Wolf", "A song of the night.", "It was warm."],
      ["c2", "THE SEAL", "Oh hush thee.", "[OPS/text/s.png]", long],
      ["c3", "The Seal", "He was born."],
    ]);
  });

  it("leaves out the title page of a book that is one story, but keeps its picture", async () => {
    const story = "<p>Once there were four rabbits.</p><p>They were printed on a card.</p>";
    const data = await makeEpub({
      a: page(`<h1>TEST</h1><div>BY</div><div>B. POTTER</div><img src="p.png"/><div>First published 1902</div><div>Printed in Britain</div>${story}`),
    });
    const { book } = await parseEpub(data, "b", dom);
    expect(book.chapters.map((c) => text(c))).toEqual([
      ["[OPS/text/p.png]", "Once there were four rabbits.", "They were printed on a card."],
    ]);
  });

  it("finds the cover, whether the book marks it the new way or the old way", async () => {
    const zip = await JSZip.loadAsync(await makeEpub({ a: page("<h1>One</h1><p>Text.</p>") }));
    const opf = await zip.file("OPS/book.opf")!.async("string");
    const read = async (item: string, meta = "") => {
      zip.file("OPS/book.opf", opf.replace("</metadata>", `${meta}</metadata>`).replace("<manifest>", `<manifest>${item}`));
      return (await parseEpub(await zip.generateAsync({ type: "uint8array" }), "b", dom)).book.cover;
    };
    expect(await read(`<item id="c" href="img/c.jpg" media-type="image/jpeg" properties="cover-image"/>`)).toBe("OPS/img/c.jpg");
    expect(await read(`<item id="c" href="c.png" media-type="image/png"/>`, `<meta name="cover" content="c"/>`)).toBe("OPS/c.png");
    expect(await read("")).toBeUndefined();
  });

  it("explains what is wrong with a broken file", async () => {
    await expect(parseEpub(await new JSZip().generateAsync({ type: "uint8array" }), "b", dom)).rejects.toThrow(
      "missing a file: META-INF/container.xml",
    );
    await expect(parseEpub(await makeEpub({ a: page("<h1>Only a heading</h1>") }), "b", dom)).rejects.toThrow(
      "No readable chapters",
    );
  });
});

describe("the language of a book", () => {
  const languageOf = async (language: string, chosen?: string) =>
    (await parseEpub(await makeEpub({ one: page("<h1>One</h1><p>A cat sat here.</p>") }, ["one"], language), "x", dom, chosen)).book.sourceLang;

  it.each([
    ["en-GB", "en"], ["en_US", "en"], ["eng", "en"], ["hin", "hi"], ["ory", "or"], ["English", "en"], ["fr", "fr"],
    ["und", "und"], ["", "und"], ["not a language", "und"],
  ])("reads the label %j as %s", (declared, code) => {
    expect(bookLanguage(declared)).toBe(code);
  });

  const labelledAs = async (label: string, text: string, chosen?: string) =>
    (await parseEpub(await makeEpub({ one: page(`<h1>1</h1><p>${text}</p>`) }, ["one"], `<dc:language>${label}</dc:language>`), "x", dom, chosen)).book.sourceLang;

  it.each([
    ["en", "hi", "होरी ने कहा कि वह घर में नहीं है और खेत को गया था।"],
    ["en", "mr", "तो घरी नाही आणि त्याची गाय शेतात आहे असे ती म्हणाली होती."],
    ["en", "ta", "ஆலிஸ் மிகவும் சோர்வாக இருந்தாள்."],
    ["en", "bn", "অ্যালিস খুব ক্লান্ত ছিল।"],
    ["en", "or", "ଆଲିସ୍ ବହୁତ ଥକି ଯାଇଥିଲା।"],
    ["en", "pa", "ਐਲਿਸ ਬਹੁਤ ਥੱਕ ਗਈ ਸੀ।"],
    ["hi", "te", "ఆలిస్ చాలా అలసిపోయింది."],
  ])("doesn't believe a label of %s on a book in %s", async (label, really, text) => {
    expect(await labelledAs(label, text)).toBe(really);
  });

  it("keeps a label that fits the text", async () => {
    expect(await labelledAs("mr", "होरी ने कहा कि वह घर में नहीं है।")).toBe("mr");
    expect(await labelledAs("en", "She said नमस्ते and then she sat down.")).toBe("en");
    // Nepali and Assamese share a script with Hindi and Bengali.
    expect(await labelledAs("ne", "उनी घर गए।")).toBe("ne");
    expect(await labelledAs("as", "তাই ঘৰলৈ গ’ল।")).toBe("as");
  });

  it("is unknown when the text doesn't fit the label or settle it", async () => {
    expect(await labelledAs("en", "रामः वनं गच्छति।")).toBe("und");
    expect(await labelledAs("hi", "Hori ne kaha ki vah ghar mein nahin hai.")).toBe("und");
    expect(await labelledAs("en", "रामः वनं गच्छति।", "hi")).toBe("hi");
  });

  it("is unknown when the book doesn't say, unless the reader does", async () => {
    expect(await languageOf("")).toBe("und");
    expect(await languageOf("", "ta")).toBe("ta");
  });
});

it("reads the rest of a book that is missing a page", async () => {
  const zip = await JSZip.loadAsync(
    await makeEpub({ one: page("<h1>One</h1><p>A cat sat here.</p>"), gone: "", two: page("<h1>Two</h1><p>Then it left.</p>") }),
  );
  zip.remove("OPS/text/gone.xhtml");
  const { book } = await parseEpub(await zip.generateAsync({ type: "uint8array" }), "x", dom);
  expect(book.chapters.map(({ title }) => title)).toEqual(["One", "Two"]);
});

describe("footnotes and poems", () => {
  const read = async (body: string) =>
    (await parseEpub(await makeEpub({ one: page(`<h1>One</h1>${body}`) }), "x", dom)).book.chapters[0]!;

  it.each([
    ["a link in a superscript", `the war<sup><a href="n.xhtml#n12">12</a></sup> ended.`],
    ["a superscript in a link", `the war<a href="#r"><sup>12</sup></a> ended.`],
    ["the way EPUB 3 marks it", `the war<a epub:type="noteref" href="#x">12</a> ended.`],
    ["square brackets", `the war<a href="#x">[12]</a> ended.`],
    ["a dagger", `the war<a href="#x">†</a> ended.`],
    ["a plain link to a note", `the war<a href="#fn12">12</a> ended.`],
    ["several at once", `the war<sup><a href="#a">12</a>, <a href="#b">13</a></sup> ended.`],
  ])("leaves out a note's number: %s", async (_, sentence) => {
    expect(text(await read(`<p>Then ${sentence}</p>`))).toEqual(["Then the war ended."]);
  });

  it("keeps powers, ordinary links, and the numbers of the notes themselves", async () => {
    const chapter = await read(
      `<p>It is 10<sup>2</sup> miles.</p><p>See <a href="#c2">chapter 2</a> or <a href="#p7">7</a> now.</p><p><a href="#fnref1">[1]</a> He means the first war.</p>`,
    );
    expect(text(chapter)).toEqual(["It is 102 miles.", "See chapter 2 or 7 now.", "[1] He means the first war."]);
  });

  it("remembers where the lines of a poem end, without changing its text", async () => {
    const chapter = await read(`<p>How doth the little crocodile<br/>Improve his shining tail.<br/><br/>He pours the waters<br/>on every scale.<br/></p>`);
    const sentences = chapter.blocks.flatMap((block) => (block.type === "p" ? block.sentences : []));
    expect(sentences.map((s) => s.text)).toEqual([
      "How doth the little crocodile Improve his shining tail.",
      "He pours the waters on every scale.",
    ]);
    const lines = sentences.map((s) => [0, ...s.breaks!].map((at, i) => s.text.slice(at, s.breaks![i])));
    expect(lines).toEqual([
      ["How doth the little crocodile ", "Improve his shining tail.", ""],
      ["He pours the waters ", "on every scale."],
    ]);
  });
});

describe("chapters that are only marked by a plain line", () => {
  const titles = async (pages: Record<string, string>) =>
    (await parseEpub(await makeEpub(pages), "x", dom)).book.chapters.map((chapter) => [chapter.title, text(chapter).join(" ")]);

  it("start at the line, which is not read as text", async () => {
    expect(
      await titles({
        cover: page("<p>गोदान</p><p>प्रेमचंद</p>"),
        one: page("<p>भाग 1</p><p>वह घर में है।</p>"),
        two: page("<p>भाग 2</p><p>वह खेत में है।</p><div>भाग 3</div><p>वह गाँव में है।</p>"),
      }),
    ).toEqual([["भाग 1", "वह घर में है।"], ["भाग 2", "वह खेत में है।"], ["भाग 3", "वह गाँव में है।"]]);
  });

  it("give way to real headings", async () => {
    expect(await titles({ one: page("<h2>रास्ता</h2><p>भाग 1</p><p>वह घर में है।</p>") })).toEqual([["रास्ता", "भाग 1 वह घर में है।"]]);
  });

  it("are not found inside a sentence", async () => {
    expect(await titles({ one: page("<h2>रास्ता</h2><p>घर।</p>"), two: page("<p>भाग 2 में वह घर में है।</p>") })).toEqual([
      ["रास्ता", "घर। भाग 2 में वह घर में है।"],
    ]);
  });
});

describe("slips in the typing", () => {
  const read = async (body: string, lang: string) => {
    const data = await makeEpub({ one: page(`<h2>1</h2>${body}`) }, undefined, `<dc:language>${lang}</dc:language>`);
    return (await parseEpub(data, "test", dom)).book.chapters[0]!.blocks.flatMap((b) => (b.type === "p" ? b.sentences : []));
  };

  it("takes a | after a word as the end of a sentence, in languages that end one with ।", async () => {
    const sentences = await read("<p>ਉਹ ਬਹੁਤ ਥੱਕ ਗਈ ਸੀ| ਉਹ ਉੱਥੇ ਹੀ ਬੈਠ ਗਈ|</p>", "pa");
    expect(sentences.map((s) => s.text)).toEqual(["ਉਹ ਬਹੁਤ ਥੱਕ ਗਈ ਸੀ।", "ਉਹ ਉੱਥੇ ਹੀ ਬੈਠ ਗਈ।"]);
  });

  it("leaves a | that divides things, and any in other languages", async () => {
    expect((await read("<p>पहला भाग यह है | दूसरा भाग वह है</p>", "hi"))[0]!.text).toContain(" | ");
    expect((await read("<p>రైన చిత్రము| గాంధార దేశం నుంచి</p>", "te"))[0]!.text).toContain("|");
  });

  it("takes out a vowel sign typed twice, and keeps emphasis and lines where they were", async () => {
    const [sentence] = await read("<p>ਸੁੁੱਚੇ ਮਨ ਦਾ <em>ਸੁੁੱਚਾ</em> ਬੰਦਾ<br/>ਰਹਿੰਦਾ ਹੈੈ।</p>", "pa");
    const { text: fixed, emphasis, breaks } = sentence!;
    expect(fixed).toBe("ਸੁੱਚੇ ਮਨ ਦਾ ਸੁੱਚਾ ਬੰਦਾ ਰਹਿੰਦਾ ਹੈ।");
    expect(emphasis!.map((range) => fixed.slice(...range))).toEqual(["ਸੁੱਚਾ"]);
    expect(breaks!.map((at) => fixed.slice(at))).toEqual(["ਰਹਿੰਦਾ ਹੈ।"]);
  });

  it("leaves doubled letters, and marks that can be doubled on purpose", () => {
    for (const text of ["ਸੱਸ ਤੇ ਮੱਮਾ", "पक्का", "ക്ഷ്്", "अ॑॑", "नन्हा"]) expect(fixSlips(text, "hi").text).toBe(text);
  });
});

describe("what comes before, after and around the chapters", () => {
  const read = async (pages: Record<string, string>) => (await parseEpub(await makeEpub(pages), "x", dom)).book.chapters;
  const titles = async (pages: Record<string, string>) => (await read(pages)).map(({ title }) => title);
  const chapter = (title: string, body = "He went down to the river.") => page(`<h2>${title}</h2><p>${body}</p>`);
  const story = { one: chapter("The Road"), two: chapter("The River"), three: chapter("The Sea") };
  const long = "The old man had walked along this road every day of his life, and he knew each stone of it. ".repeat(3);

  it("leaves out a page named after the book with only its licence or its list of chapters", async () => {
    const licence = page("<h1>Test</h1><p>See https://creativecommons.org/licenses/by/4.0</p>");
    const list = page("<h1>Test</h1><p>The Road</p><p>The River</p><p>The Sea</p>");
    expect(await titles({ licence, ...story })).toEqual(["The Road", "The River", "The Sea"]);
    expect(await titles({ list, ...story })).toEqual(["The Road", "The River", "The Sea"]);
  });

  it("keeps such a page if it has a foreword", async () => {
    const foreword = page(`<h1>Test</h1><p>© 1940</p>${`<p>${long}${long}</p>`.repeat(3)}`);
    expect(await titles({ foreword, ...story })).toHaveLength(4);
  });

  it("leaves out pages that the book says are not for reading, and keeps sections called Figures", async () => {
    const setApart = page(`<section epub:type="copyright-page"><h2>Droits</h2><p>Tous droits.</p></section>`);
    expect(await titles({ setApart, ...story, index: chapter("Index"), figures: chapter("Figures") })).toEqual([
      "The Road", "The River", "The Sea", "Figures",
    ]);
  });

  it("leaves out the whole book on one page if each chapter follows on its own", async () => {
    const bodies = ["a", "b", "c"].map((name) =>
      Array.from({ length: 20 }, (_, i) => `<p>This is sentence ${name}${i} of a long story about a man who lived by the river.</p>`).join(""),
    );
    const [one, two, three] = bodies.map((body, i) => page(`<h2>Story ${"ABC"[i]}</h2>${body}`));
    const whole = page(`<h2>All</h2>${bodies.join("")}`);
    const pages = { one: one!, two: two!, three: three! };
    expect(await titles({ whole, ...pages })).toEqual(["Story A", "Story B", "Story C"]);
    // The last chapter is only on that page.
    const longer = page(`<h2>All</h2>${bodies.join("")}<p>The End</p><p>${long}</p>`);
    const chapters = await read({ longer, ...pages });
    expect(chapters.map(({ title }) => title)).toEqual(["Story A", "Story B", "Story C", "The End"]);
    expect(text(chapters[3]!).join(" ")).toContain("he knew each stone");
  });

  it("says which play an act belongs to, but not for what follows the last one", async () => {
    const play = (name: string) => page(`<h1>${name}</h1><p><a href="#x">Act I</a> <a href="#y">Act II</a></p>`);
    const chapters = await read({
      hamlet: play("Hamlet"), h1: chapter("Act I"), h2: chapter("Act II"),
      lear: page("<h1>King Lear</h1>"), l1: chapter("Act I"), l2: chapter("Act II"), poem: chapter("A Poem"),
    });
    expect(chapters.map(({ title, part }) => [part, title])).toEqual([
      ["Hamlet", "Act I"], ["Hamlet", "Act II"], ["King Lear", "Act I"], ["King Lear", "Act II"], [undefined, "A Poem"],
    ]);
  });

  it("keeps the book when it follows the dedication on the same page", async () => {
    const novel = `<p>${long}</p>`.repeat(90);
    expect(await titles({ one: page(`<h2>Dedication:</h2><p>For Ann.</p><h3>Part I: The Road</h3>${novel}`), two: chapter("The Sea") })).toEqual(["Part I: The Road", "The Sea"]);
    const [first] = await read({ one: page(`<h2>Dedication</h2><p>For Ann.</p>${novel}`), two: chapter("The Sea") });
    expect(text(first!)).toHaveLength(91);
    expect(first!.title).toBe("");
    expect(await titles({ one: page("<h2>Dedication</h2><p>For Ann.</p>"), two: chapter("The Sea") })).toEqual(["The Sea"]);
    expect(await titles({ index: page(`<h2>Index</h2><h3>A</h3>${novel}`), two: chapter("The Sea") })).toEqual(["The Sea"]);
  });

  it("starts a chapter above a heading that only stands over its notes", async () => {
    const data = await makeEpub({ one: page(`<p>${long}</p><p>He left.</p><h2>Notes</h2><p>1. A road.</p>`), two: page(`<p>${long}</p><h2>Notes</h2><p>2. A sea.</p>`) });
    const { chapters } = (await parseEpub(await withContents(data, { one: "The Road", two: "The Sea" }), "x", dom)).book;
    expect(chapters.map(({ title }) => title)).toEqual(["The Road", "The Sea"]);
    expect(text(chapters[0]!).at(-1)).toContain("A road.");
  });

  it("keeps a foreword without a heading, but not a cover or a page about the rights", async () => {
    expect(await read({ foreword: page(`<p>${long}</p>`.repeat(3)), ...story })).toHaveLength(4);
    expect(await read({ cover: page("<p>Test</p>"), rights: page(`<p>All rights reserved. ${long}</p>`.repeat(4)), ...story })).toHaveLength(3);
    expect(await read({ praise: page(`<p>Praise for Test</p>${`<p>${long}</p>`.repeat(4)}`), ...story })).toHaveLength(3);
  });

  it("leaves out marks of a wiki, but only in a book that comes from one", async () => {
    const marks = "<p>&lt;poem> He left}} home.</p><p>class=\"wikitable \"</p><p>style=\"text-indent: 1cm;\">She stayed.</p>";
    const [wiki] = await read({ one: page(`<h2>The Road</h2><span about="#mwt1"/>${marks}`) });
    expect(text(wiki!)).toEqual(["He left home.", "She stayed."]);
    const [other] = await read({ one: page("<h2>The Road</h2><p>Write a[[0]] and {{ name }}.</p>") });
    expect(text(other!)).toEqual(["Write a[[0]] and {{ name }}."]);
  });

  it("leaves out page numbers that are put in the margin", async () => {
    const [first] = await read({ one: page('<h2>The Road</h2><p><span style="position:absolute; left:1em">[ 16 ]</span>He left.</p>') });
    expect(text(first!)).toEqual(["He left."]);
  });

  it("keeps a dedication that is a whole letter, but not a short one", async () => {
    expect(await titles({ one: chapter("Dedication", long.repeat(4)), two: chapter("Chapter 1") })).toEqual(["Dedication", "Chapter 1"]);
    expect(await titles({ one: chapter("Dedication", "For Ann."), two: chapter("Chapter 1") })).toEqual(["Chapter 1"]);
  });

  it("keeps a note that stands before the first chapter, but not a list of the chapters", async () => {
    const one = page("<h2>Chapter 1</h2><p>It began.</p>");
    const opening = async (pages: Record<string, string>) => text((await read(pages))[0]!)[0];
    expect(await opening({ note: page(`<p>${long}</p>`), one })).toMatch(/^The old man had walked/);
    expect(await opening({ title: page("<h1>Test</h1><p>Copyright 1897</p>"), note: page(`<p>${long}</p>`), one, two: one, three: one, four: one })).toMatch(/^The old man had walked/);
    const list = `Chapter: ${Array.from({ length: 80 }, () => "XVI.").join(", ")}`;
    expect(await opening({ note: page(`<p>${list}</p>`), one })).toBe("It began.");
    expect(await opening({ note: page(`<p>${long} https://example.org</p>`), one })).toBe("It began.");
  });

  it("leaves out a page with only the author's name", async () => {
    const pages = { title: page("<h1>Test</h1><h3>Ann Lee</h3><p>Free Books, 2010</p>"), one: page("<h1>One</h1><p>It began.</p>") };
    const data = await makeEpub(pages, undefined, "<dc:creator>Ann Lee</dc:creator><dc:language>en</dc:language>");
    expect((await parseEpub(data, "x", dom)).book.chapters.map(({ title }) => title)).toEqual(["One"]);
  });

  it("names the parts of a book whose chapters are numbered again in each", async () => {
    const chapters = (names: string[]) => names.map((name) => `<h2>${name}</h2><p>It began.</p>`).join("");
    const first = page(`<h2>Book the First</h2>${chapters(["Chapter I. The Mail", "Chapter II. The Shop"])}`);
    const second = page(`<h2>Book the Second</h2>${chapters(["Chapter I. Five Years Later", "Chapter II. A Sight", "Chapter III. A Knock"])}`);
    expect((await read({ first, second, last: chapter("Afterword") })).map(({ part }) => part)).toEqual(["Book the First", "Book the First", "Book the Second", "Book the Second", "Book the Second", undefined]);
  });

  it("starts a chapter at its number, and not at the part's name above it", async () => {
    const chapter = (n: number, above = "") => page(`${above}<h3>[ ${n} ]</h3><p>It began.</p>`);
    const chapters = await read({ one: chapter(1, "<h2>— I —</h2>"), two: chapter(2), three: chapter(3), four: chapter(4, "<h2>— II —</h2>"), five: chapter(5) });
    expect(chapters.map((chapter) => text(chapter))).toEqual(Array(5).fill(["It began."]));
    expect(namesOfChapters(chapters).map(({ number, title }) => [number, title])).toEqual([1, 2, 3, 4, 5].map((n) => [n, ""]));
  });

  it("puts a space between a heading's number and its title", async () => {
    expect(await titles({ one: page("<h2><span>1.1</span><span>The Elements</span></h2><p>It began.</p>") })).toEqual(["1.1 The Elements"]);
    expect(await titles({ one: page("<h2>The <span>1</span><span>st</span> Day</h2><p>It began.</p>") })).toEqual(["The 1st Day"]);
  });

  it("takes a chapter's name from the contents if its heading is empty or only says Contents", async () => {
    const body = "<p>It began.</p>";
    const data = await withContents(await makeEpub({ one: page(`<h1></h1>${body}`), two: page(`<h1>विषय सूची</h1>${body}`), three: page(`<h1>Three</h1>${body}`) }), { one: "Part 1", two: "अंक 2", three: "Part 3" });
    const { book } = await parseEpub(data, "x", dom);
    expect(book.chapters.map(({ title }) => title)).toEqual(["Part 1", "अंक 2", "Three"]);
  });

  it("leaves out what Wikisource adds to its pages: licences, errors, links to scans, indexes and lists of links", async () => {
    const wiki = `<p about="#mwt1" typeof="mw:Transclusion">It began. {{{1}}}<span class="error" typeof="mw:Extension/x">Too big</span><a rel="mw:WikiLink" href="x">পাতা:বই.djvu/৭৫</a> <a rel="mw:WikiLink" href="y">Ann</a> left.</p>`;
    const rows = Array.from({ length: 5 }, (_, i) => `<tr class="wst-toc-row-2-1"><td>Song</td><td>${i}</td></tr>`).join("");
    const [first] = await read({ one: page(`<h2>One</h2>${wiki}<table>${rows}</table><table><tr><td>A real table.</td></tr></table><div class="licenseContainer"><p>This work is in the public domain.</p></div><table class="toccolours"><tr><td>Chapters <a href="one.xhtml">The first one</a></td></tr></table><p class="noprint">Listen</p>`) });
    expect(text(first!)).toEqual(["It began. Ann left.", "A real table."]);
  });

  it("reads a page once, in its last place, if the book lists it twice", async () => {
    const data = await makeEpub({ one: chapter("The Road"), note: chapter("Foreword"), two: chapter("The River") }, ["one", "note", "one", "two"]);
    expect((await parseEpub(data, "x", dom)).book.chapters.map(({ title }) => title)).toEqual(["Foreword", "The Road", "The River"]);
  });

  it("refuses a book from Wikisource whose chapters are only on the site, but not one chapter that links to others", async () => {
    const site = "https://hi.wikisource.org/wiki/";
    const links = Array.from({ length: 8 }, (_, i) => `<li><a href="${site}Book/${i}">Chapter ${i}</a></li>`).join("");
    const from = (source: string, body: string) =>
      makeEpub({ one: page(`<h2>One</h2><p>It began.</p>${body}`) }, undefined, `<dc:language>en</dc:language><dc:source>${site}${source}</dc:source>`).then((data) => parseEpub(data, "x", dom));
    await expect(from("Book", `<ol>${links}</ol>`)).rejects.toThrow(MissingTextError);
    expect((await from("Book/1", `${"<p>He went on along the road until it was dark.</p>".repeat(30)}<ol>${links}</ol>`)).book.chapters).toHaveLength(1);
    expect((await from("Book", `<p>As he says in ${links.replace(/<\/?li>/g, " and in ")} it is so.</p>`)).book.chapters).toHaveLength(1);
  });

  it("takes the name of a page off the title that Wikisource gives a book", async () => {
    const titleOf = async (title: string) => {
      const zip = await JSZip.loadAsync(await makeEpub({ one: page("<h2>One</h2><p>It began.</p>") }));
      zip.file("OPS/book.opf", (await zip.file("OPS/book.opf")!.async("string")).replace("Test", title));
      return (await parseEpub(await zip.generateAsync({ type: "uint8array" }), "x", dom)).book.title;
    };
    expect(await titleOf("యెంకి పాటలు — ముఖపత్రం")).toBe("యెంకి పాటలు");
    expect(await titleOf("महाबळेश्वर — महाबळेश्वर")).toBe("महाबळेश्वर");
    expect(await titleOf("ਖੁਲ੍ਹੇ ਲੇਖ — ਪਿਆਰ")).toBe("ਖੁਲ੍ਹੇ ਲੇਖ — ਪਿਆਰ");
  });

  describe("a very long chapter", () => {
    const scene = (name: string, sentences = 400) => Array.from({ length: sentences }, (_, i) => `<p>He saw ${name} number ${i}.</p>`).join("");
    const names = ["roads", "rivers", "seas", "hills", "towns"];
    const summary = (chapters: Chapter[]) => chapters.map(({ part, title, blocks }) => [part, title, blocks.length]);

    it("is split between its scenes, but not into short ones", async () => {
      const long = page(`<h2>Part I</h2>${names.map((name) => scene(name)).join("<p> # </p>")}<hr/>${scene("last", 50)}`);
      expect(summary(await read({ long, two: chapter("The Sea") }))).toEqual([
        ...[400, 400, 400, 400, 450].map((length) => ["Part I", "", length]),
        [undefined, "The Sea", 1],
      ]);
    });

    it("is split at its small headings, which are then its titles", async () => {
      const long = page(`<h1>Git Tools</h1><p>Hello.</p>${names.map((name) => `<h2>About ${name}</h2>${scene(name)}<h3>More</h3><aside><h2>Tip</h2><p>Rest.</p></aside>`).join("")}`);
      const chapters = await read({ long, two: chapter("The Sea") });
      expect(chapters.map(({ part, title }) => [part, title])).toEqual([
        ...names.map((name) => ["Git Tools", `About ${name}`]), [undefined, "The Sea"],
      ]);
      expect(text(chapters[0]!).slice(0, 2)).toEqual(["Hello.", "He saw roads number 0."]);
      expect(text(chapters[1]!)[0]).toBe("He saw rivers number 0.");
    });

    it("is split at the sections of the contents, unless those are too short to be chapters", async () => {
      const read = async (count: number, length: number) => {
        const pages = Array.from({ length: count }, (_, i) => [`s${i}`, page(scene(`${i}`, length))]);
        const data = await withContents(await makeEpub({ one: page(`<h1>Songs</h1>`), ...Object.fromEntries(pages), last: chapter("The Sea") }), { one: "Songs", last: "The Sea" });
        const zip = await JSZip.loadAsync(data);
        const nav = await zip.file("OPS/nav.xhtml")!.async("string");
        const inner = pages.map(([name]) => `<li><a href="text/${name}.xhtml">Song ${name}</a></li>`).join("");
        zip.file("OPS/nav.xhtml", nav.replace("Songs</a>", `Songs</a><ol>${inner}</ol>`));
        return summary((await parseEpub(await zip.generateAsync({ type: "uint8array" }), "x", dom)).book.chapters);
      };
      expect(await read(4, 400)).toEqual([...[0, 1, 2, 3].map((i) => ["Songs", `Song s${i}`, 400]), [undefined, "The Sea", 1]]);
      // Even then no song is cut in two.
      expect(await read(200, 8)).toEqual([...[304, 304, 304, 304, 384].map((length) => ["Songs", "", length]), [undefined, "The Sea", 1]]);
    });

    it("is split evenly at the ends of paragraphs if nothing says where", async () => {
      const chapters = await read({ long: page(`<h2>Part I</h2>${scene("a", 2000)}`), two: chapter("The Sea") });
      expect(summary(chapters)).toEqual([...Array(4).fill(["Part I", "", 500]), [undefined, "The Sea", 1]]);
      expect(chapters.slice(0, 4).flatMap(text)).toEqual(Array.from({ length: 2000 }, (_, i) => `He saw a number ${i}.`));
    });

    it("doesn't shift the numbers of a book that numbers its chapters", async () => {
      const long = page(`<h2>Chapter 1</h2>${names.map((name) => scene(name)).join("<hr/>")}`);
      const chapters = await read({ long, two: chapter("Chapter 2"), three: chapter("Chapter 3") });
      expect(namesOfChapters(chapters).map(({ part, number, title }) => part ?? number ?? title)).toEqual([...Array(5).fill("Chapter 1"), 2, 3]);
      expect(chapters.map(({ title }) => title)).toEqual(["1/5", "2/5", "3/5", "4/5", "5/5", "Chapter 2", "Chapter 3"]);
      const plain = await read({ long: page(`<h2>1</h2>${scene("a", 1600)}`), two: chapter("2"), three: chapter("3") });
      expect(namesOfChapters(plain).slice(-2).map(({ number }) => number)).toEqual([2, 3]);
    });

    it("has no part without text, whatever comes after its last sentence", async () => {
      for (const [end, last] of [["<p>* * *</p>", []], ["<hr/>", []], [`<img src="end.png"/>`, ["[OPS/text/end.png]"]]] as const) {
        const chapters = await read({ long: page(`<h2>Part I</h2>${scene("a", 1600)}${end}`), two: chapter("The Sea") });
        expect(chapters.map(({ title, part }) => part ?? title)).toEqual(["Part I", "Part I", "Part I", "The Sea"]);
        expect(text(chapters[2]!).slice(-1 - last.length)).toEqual(["He saw a number 1599.", ...last]);
      }
    });

    it("keeps a last heading with nothing under it as text, and not as a chapter", async () => {
      const long = page(`<h1>Git Tools</h1>${names.map((name) => `<h2>About ${name}</h2>${scene(name)}`).join("")}<h2>The End</h2><img src="end.png"/>`);
      const chapters = await read({ long, two: chapter("The Sea") });
      expect(chapters.map(({ title }) => title)).toEqual([...names.map((name) => `About ${name}`), "The Sea"]);
      expect(text(chapters[4]!).slice(-3)).toEqual(["He saw towns number 399.", "The End", "[OPS/text/end.png]"]);
    });

    it("stays whole if it isn't that long", async () => {
      expect(await read({ one: page(`<h2>Part I</h2>${scene("a", 700)}<hr/>${scene("b", 700)}`), two: chapter("The Sea") })).toHaveLength(2);
    });
  });

  it("splits a very long book at lines that number its chapters", async () => {
    const body = "<p>He went to the river. She stayed at home.</p>".repeat(160);
    const chapters = await read({ all: page(`<h1>Test</h1>${`<p>${long}</p>`.repeat(3)}<p>=== Text</p>${[1, 2, 3].map((n) => `<p>${n}.</p>${body}`).join("")}`) });
    expect(chapters.map(({ title }) => title.replace(".", ""))).toEqual(["", "1", "2", "3"]);
    expect(text(chapters[1]!)[0]).toBe("He went to the river. She stayed at home.");
  });

  it("splits a very long book without headings at the lines that look like one", async () => {
    const story = (name: string) => `<div style="text-align:center"><b>${name}</b></div>${"<p>He went to the river. She stayed at home.</p>".repeat(160)}`;
    const chapters = await read({ all: page(`<h1>Test</h1>${["The Road", "The River", "The Sea"].map(story).join("")}`) });
    expect(chapters.map(({ title }) => title)).toEqual(["The Road", "The River", "The Sea"]);
  });

  it("does not take a mention of a chapter for a list of them, or a video for text", async () => {
    const one = page(`<h2>The Road</h2><p>As we saw in <a href="two.xhtml">Chapter 4</a>, he left.</p><video src="a.mp4">Your browser is too old.</video>`);
    const [first, second] = await read({ one, two: chapter("The River") });
    expect([first!.title, second!.title]).toEqual(["The Road", "The River"]);
    expect(text(first!).join(" ")).toBe("As we saw in Chapter 4, he left.");
  });
});
