/*
 * What the editor needs from outside to show and take in images, given
 * by the note through the `imageHost` facet.
 */
import { Facet } from "@codemirror/state";

/** What the editor needs from outside to show and to take in images. */
export interface ImageHost {
  /**
   * A URL the browser can show for the image a note addresses with
   * `target`, the address in `![alt](target)`. `null` if there is no such
   * image in the vault.
   */
  load(target: string): Promise<string | null>;
  /**
   * Saves an image, or another file a note can show, that was pasted or
   * dropped. Resolves with the Markdown that shows it.
   */
  save(file: File): Promise<string>;
  /**
   * Saves one that was dropped as a path: some systems give a file
   * dragged from the file manager as its absolute path, not its content.
   * Resolves with the Markdown that shows it.
   */
  importFile(path: string): Promise<string>;
  /** Tells the user why something dropped on the note was not taken. */
  refuse(reason: string): void;
  /** Shows an image of the note on its own, over the whole window. */
  open(image: ShownImage): void;
  /**
   * The sizes of the images of the note, by their address in it, `null`
   * for one that showed no image: kept by the host for longer than the
   * editor, so a note opened again draws its images at their size at
   * once, and knows the height of those below. Without it, the editor
   * keeps its own.
   */
  readonly sizes?: ImageSizes;
}

/** The real size of an image, in pixels. */
export interface ImageSize {
  width: number;
  height: number;
}

/** Image sizes by their address in a note, `null` for none there. */
export type ImageSizes = Map<string, ImageSize | null>;

/** An image of a note, ready to be shown. */
export interface ShownImage {
  /** What `ImageHost.load` gave for it. */
  url: string;
  /** The address in the note, `target` in `![alt](target)`. */
  target: string;
  alt: string;
}

/** The image host of an editor. Without one, images stay text. */
export const imageHost = Facet.define<ImageHost, ImageHost | null>({
  combine: (hosts) => hosts[0] ?? null,
});
