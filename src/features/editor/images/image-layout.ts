/** The side an image stands on, the text of the note going round it. */
export type ImageFloat = "left" | "right";

/**
 * How an image is laid out, written after its alt text with "|", as
 * `![Cat|right|300](cat.png)`: the width as Obsidian writes it, the side
 * as the CSS snippets for Obsidian do. Other apps show the alt text as
 * it is, and the image as usual.
 */
export interface ImageLayout {
  /** The alt text alone, before the first "|". */
  alt: string;
  float: ImageFloat | null;
  /** The most it is drawn wide, in pixels. */
  width: number | null;
}

const FLOATS: readonly string[] = ["left", "right"];
/** "300", or "300x200" as Obsidian writes a width and a height. */
const WIDTH = /^(\d+)(?:x\d+)?$/;

/** The layout written in the alt text of an image (`ImageLayout`). */
export function parseImageAlt(raw: string): ImageLayout {
  const [alt = "", ...parts] = raw.split("|");
  let float: ImageFloat | null = null;
  let width: number | null = null;
  for (const part of parts) {
    const word = part.trim().toLowerCase();
    if (FLOATS.includes(word)) float = word as ImageFloat;
    const size = WIDTH.exec(word);
    if (size !== null && Number(size[1]) > 0) width = Number(size[1]);
  }
  return { alt: alt.trim(), float, width };
}

/**
 * The alt text with the side of the image set, or taken away: right
 * after the alt text itself, the other parts kept as they were.
 */
export function withImageFloat(raw: string, float: ImageFloat | null): string {
  const [alt = "", ...parts] = raw.split("|");
  const rest = parts.filter(
    (part) => !FLOATS.includes(part.trim().toLowerCase()),
  );
  return [alt, ...(float === null ? [] : [float]), ...rest].join("|");
}
