/**
 * How an image is laid out, written after its alt text with "|", as
 * `![Cat|300](cat.png)`: the width as Obsidian writes it. Other apps show
 * the alt text as it is, and the image as usual.
 */
export interface ImageLayout {
  /** The alt text alone, before the first "|". */
  alt: string;
  /** The most it is drawn wide, in pixels. */
  width: number | null;
}

/** "300", or "300x200" as Obsidian writes a width and a height. */
const WIDTH = /^(\d+)(?:x\d+)?$/;

/** The layout written in the alt text of an image (`ImageLayout`). */
export function parseImageAlt(raw: string): ImageLayout {
  const [alt = "", ...parts] = raw.split("|");
  let width: number | null = null;
  for (const part of parts) {
    const size = WIDTH.exec(part.trim().toLowerCase());
    if (size !== null && Number(size[1]) > 0) width = Number(size[1]);
  }
  return { alt: alt.trim(), width };
}
