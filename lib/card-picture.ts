import type { Picture } from "./alice";
import { SITE } from "./config/site";
import { fitText, type Measure, oneLine } from "./fit-text";

/** Four by five, which chats and feeds show larger than a wide picture. */
const WIDTH = 1080;
const HEIGHT = 1350;
const EDGE = 72;
const INNER = WIDTH - 2 * EDGE;
/** Always the light page, whichever one the reader uses. */
const INK = "#161414";
const PAPER = "#ffffff";
const MUTED = "#5a5f63";

type Named = { text: string; lang: string };
export type CardPicture = {
  headline: string;
  body: string;
  lang: string;
  title: Named;
  author?: Named;
  picture?: Picture;
  /** The CSS variable of the card's color. */
  color: string;
};

/** The fonts that globals.css gives a language. */
function fontsFor(lang: string) {
  const probe = document.body.appendChild(document.createElement("span"));
  probe.lang = lang;
  const style = getComputedStyle(probe);
  const fonts = { ui: style.getPropertyValue("--ui"), reading: style.getPropertyValue("--reading") };
  probe.remove();
  return fonts;
}

/** Draws a card the way it looks in the app, with the book's name under it. Nothing leaves the device. */
export async function drawCard({ headline, body, lang, title, author, picture, color }: CardPicture): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d")!;
  context.textBaseline = "alphabetic";

  const styles = {
    headline: { weight: 500, family: fontsFor(lang).reading },
    body: { weight: 400, family: fontsFor(lang).ui },
    title: { weight: 600, family: fontsFor(title.lang).ui },
    author: { weight: 400, family: fontsFor(author?.lang ?? title.lang).ui },
    site: { weight: 700, family: fontsFor("en").ui },
  };
  const font = (style: keyof typeof styles, size: number) => `${styles[style].weight} ${size}px ${styles[style].family}`;
  const measure =
    (style: keyof typeof styles): Measure =>
    (text, size) => {
      context.font = font(style, size);
      return context.measureText(text).width;
    };
  const write = (style: keyof typeof styles, size: number, text: string, x: number, y: number, ink = INK) => {
    context.font = font(style, size);
    context.fillStyle = ink;
    context.fillText(text, x, y);
  };
  const block = (style: keyof typeof styles, { lines, size, lineHeight }: ReturnType<typeof fitText>, top: number) =>
    // The letters sit in the middle of their line, as they do on a page.
    lines.forEach((line, i) => write(style, size, line, EDGE, top + i * lineHeight + lineHeight / 2 + size * 0.32));

  // A canvas doesn't wait for fonts by itself.
  const texts = { headline, body, title: title.text, author: author?.text ?? "", site: SITE.name };
  await Promise.allSettled(
    (Object.keys(styles) as (keyof typeof styles)[]).flatMap((style) =>
      // One at a time, because each has a stand-in made from Arial, and phones without Arial report that as a failure.
      styles[style].family.split(",").map((family) => document.fonts.load(`${styles[style].weight} 40px ${family}`, texts[style])),
    ),
  );

  const image = picture && new Image();
  if (image) {
    image.src = picture.src;
    await image.decode();
  }

  // The white part is as tall as its text. The color takes the rest.
  const lines = fitText(body, { width: INNER, height: 290 }, { most: 42, least: 28, lineHeight: 1.5, balance: true }, measure("body"));
  const beside = image && fitText(headline, { width: INNER, height: 300 }, { most: 84, least: 44, lineHeight: 1.3, balance: true }, measure("headline"));
  const footer = HEIGHT - EDGE - 76;
  const bodyTop = footer - 52 - lines.height;
  const paper = bodyTop - (beside ? beside.height + 20 : 0) - 56;

  context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(color);
  context.fillRect(0, 0, WIDTH, paper);
  context.fillStyle = PAPER;
  context.fillRect(0, paper, WIDTH, HEIGHT - paper);

  if (image) {
    const room = { width: INNER, height: paper - EDGE - 32 };
    const scale = Math.min(room.width / image.naturalWidth, room.height / image.naturalHeight);
    const [width, height] = [image.naturalWidth * scale, image.naturalHeight * scale];
    // The white paper of line art takes on the card's color.
    context.globalCompositeOperation = picture.inColor ? "source-over" : "multiply";
    context.drawImage(image, (WIDTH - width) / 2, EDGE + (room.height - height) / 2, width, height);
    context.globalCompositeOperation = "source-over";
    block("headline", beside!, paper + 56);
  } else {
    const room = { width: INNER, height: paper - 2 * EDGE };
    const large = fitText(headline, room, { most: 168, least: 56, lineHeight: 1.24, balance: true }, measure("headline"));
    block("headline", large, (paper - large.height) / 2);
  }
  block("body", lines, bodyTop);

  context.font = font("site", 46);
  const site = context.measureText(SITE.name).width;
  write("site", 46, SITE.name, WIDTH - EDGE - site, footer + 62);
  const room = INNER - site - 48;
  write("title", 32, oneLine(title.text, room, 32, measure("title")), EDGE, footer + (author ? 24 : 58));
  if (author) write("author", 30, oneLine(author.text, room, 30, measure("author")), EDGE, footer + 64, MUTED);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The card could not be drawn"))), "image/png"),
  );
}

/**
 * Opens the device's share menu with the picture, the message and a link to Burrow. Where there is none for
 * pictures, it downloads the picture and copies the message, if the browser allows that.
 */
export async function sharePicture(blob: Blob, name: string, message: string): Promise<"shared" | "copied" | "downloaded"> {
  // The link is part of the text, because many apps drop a link that comes separately with a picture.
  const text = `${message}\n${location.origin}`;
  const files = [new File([blob], name, { type: blob.type })];
  if (navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, text });
      return "shared";
    } catch (error) {
      // The reader closed the menu. Anything else, such as a tap too long ago, still leaves the download.
      if (error instanceof DOMException && error.name === "AbortError") return "shared";
    }
  }
  // Before the download, which can take the focus that copying needs.
  const copied = await navigator.clipboard?.writeText(text).then(() => true, () => false);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return copied ? "copied" : "downloaded";
}
