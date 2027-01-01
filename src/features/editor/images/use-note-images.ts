import { attachmentLink, type NotePath, type Vault } from "@carbon/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "../../i18n/i18n";
import { imageEndingOf, imageTypeOf } from "../../image/image-file";
import { opensInTab } from "../../media/media-file";
import { measureImagesOf } from "./image-sizes";
import { type ImageHost, type ImageSizes, type ShownImage } from "./image-host";
import { errorText } from "../../i18n/error-text";
import { nameOf } from "../../../lib/paths";

export interface NoteImages {
  host: ImageHost;
  /** Why the last pasted or dropped file was not taken, for the user. */
  error: string | null;
  dismissError(): void;
  /** The image shown on its own, over the whole window, if one is. */
  shown: ShownImage | null;
  /**
   * Whether the sizes of the images at the start of the note are known,
   * or it took too long to wait for them: the note is shown from then.
   */
  ready: boolean;
  closeShown(): void;
}

/** How long a note waits for the sizes of its images to open, at most. */
const IMAGES_WAIT = 200;

/**
 * The sizes of the images of each note, kept while the vault is open: a
 * note opened again draws its images at their size at once, and the
 * editor knows the height of those out of sight, so the scroll bar does
 * not grow as they load.
 */
const sizesByVault = new WeakMap<Vault, Map<NotePath, ImageSizes>>();

function sizesOf(vault: Vault, path: NotePath): ImageSizes {
  let notes = sizesByVault.get(vault);
  if (notes === undefined) {
    notes = new Map();
    sizesByVault.set(vault, notes);
  }
  let sizes = notes.get(path);
  if (sizes === undefined) {
    sizes = new Map();
    notes.set(path, sizes);
  }
  return sizes;
}

/** Keeps the sizes of the images of a note renamed from `from` to `to`. */
export function moveImageSizes(
  vault: Vault,
  from: NotePath,
  to: NotePath,
): void {
  const sizes = sizesOf(vault, from);
  sizesByVault.get(vault)?.delete(from);
  sizesByVault.get(vault)?.set(to, sizes);
}

/**
 * The images of one note: reads the ones it shows from the vault, and
 * saves the ones pasted or dropped into it as attachments.
 */
export function useNoteImages(
  vault: Vault,
  path: NotePath,
  /** The text of the note once it is read, `null` before. */
  text: string | null,
): NoteImages {
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<ShownImage | null>(null);

  // Image bytes are handed to the browser as object URLs, one per file,
  // kept for as long as the note is open, also once it is renamed: the
  // editor stays and shows them.
  const urls = useRef(new Map<string, Promise<string | null>>());
  useEffect(() => {
    const cache = urls.current;
    return () => {
      for (const url of cache.values()) {
        void url.then((value) => value !== null && URL.revokeObjectURL(value));
      }
      cache.clear();
    };
  }, [vault]);

  const host = useMemo<ImageHost>(() => {
    /** Runs a save; resolves with the Markdown that shows the file. */
    async function saved(save: () => Promise<string>): Promise<string> {
      try {
        const link = markdownFor(path, await save());
        setError(null);
        return link;
      } catch (reason) {
        const message = errorText(reason);
        setError(t("images.saveFailed", { reason: message }));
        throw reason;
      }
    }

    return {
      async load(target) {
        const file = await vault.attachments.find(path, target);
        if (file === null) return null;
        const type = imageTypeOf(file);
        if (type === null) return null;
        let url = urls.current.get(file);
        if (url === undefined) {
          url = vault.attachments.read(file).then(
            (bytes) => URL.createObjectURL(new Blob([bytes.slice()], { type })),
            () => null,
          );
          urls.current.set(file, url);
        }
        return url;
      },

      save: (image) =>
        saved(async () => {
          const bytes = new Uint8Array(await image.arrayBuffer());
          return vault.attachments.save(nameFor(image), bytes, path);
        }),

      importFile: (source) =>
        saved(() => vault.attachments.import(source, path)),

      refuse: setError,

      open: setShown,

      sizes: sizesOf(vault, path),
    };
  }, [vault, path]);

  // The note opens once the images in sight have their size, so they
  // take their place at once; not later than `IMAGES_WAIT`. Shown from
  // then on, whatever its name becomes.
  const [ready, setReady] = useState(false);
  const firstText = useRef(text);
  firstText.current ??= text;
  const hasText = text !== null;
  useEffect(() => {
    const opening = firstText.current;
    if (!hasText || opening === null) return;
    let stale = false;
    const done = () => {
      if (!stale) setReady(true);
    };
    const timer = setTimeout(done, IMAGES_WAIT);
    void measureImagesOf(host, opening).then(done);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [host, hasText]);

  return {
    host,
    ready,
    error,
    dismissError: () => setError(null),
    shown,
    closeShown: () => setShown(null),
  };
}

/**
 * What shows the file at `file` in the note at `note`: an image as Markdown
 * has it, a PDF, an audio or a video as an embed, which Markdown has no
 * way to write. A name that a wiki link cannot hold gives a plain link.
 */
export function markdownFor(note: NotePath, file: string): string {
  const address = attachmentLink(note, file);
  if (imageTypeOf(file) !== null || !opensInTab(file)) return `![](${address})`;
  if (!/[[\]|#^]/.test(file)) return `![[${file}]]`;
  return `[${nameOf(file).replace(/[[\]]/g, "\\$&")}](${address})`;
}

/**
 * The file name for a pasted or dropped image. An image copied from a
 * program has no name of its own, only "image.png": it is named by the
 * time instead, so that pasted images sort in the order they were added.
 */
function nameFor(image: File): string {
  if (image.name !== "" && !/^image\.\w+$/i.test(image.name)) return image.name;
  const ending = imageEndingOf(image.type) ?? "png";
  const two = (n: number) => String(n).padStart(2, "0");
  const now = new Date();
  const date = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}`;
  const time = `${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
  return `pasted-${date}-${time}.${ending}`;
}
