import { imageTypeOf } from "../image/image-file";

/** What a file that is not a note is shown as. */
export type FileKind = "image" | "pdf" | "audio" | "video";

/** The files shown besides images, by the ending of their name. */
const MEDIA_TYPES: Readonly<Record<string, readonly [FileKind, string]>> = {
  pdf: ["pdf", "application/pdf"],
  mp3: ["audio", "audio/mpeg"],
  wav: ["audio", "audio/wav"],
  ogg: ["audio", "audio/ogg"],
  opus: ["audio", "audio/ogg"],
  flac: ["audio", "audio/flac"],
  m4a: ["audio", "audio/mp4"],
  mp4: ["video", "video/mp4"],
  webm: ["video", "video/webm"],
  mov: ["video", "video/quicktime"],
  mkv: ["video", "video/x-matroska"],
};

/** How a file is shown and its media type, by its name; `null` if it is not. */
export function fileTypeOf(
  name: string,
): { kind: FileKind; type: string } | null {
  const image = imageTypeOf(name);
  if (image !== null) return { kind: "image", type: image };
  const ending = /\.([^./]+)$/.exec(name)?.[1].toLowerCase() ?? "";
  if (!Object.hasOwn(MEDIA_TYPES, ending)) return null;
  const [kind, type] = MEDIA_TYPES[ending];
  return { kind, type };
}

/** Whether a file that is not a note opens in a tab. */
export function opensInTab(path: string): boolean {
  return fileTypeOf(path) !== null;
}

/**
 * What the part after "#" of `![[file.pdf#page=3]]` or `[[clip.mp4#t=90]]`
 * asks for: the page of a PDF, from 1, or the second to start at.
 */
export function startOf(fragment: string | null): number | null {
  const found = /(?:^|&)(?:page|t)=(\d+(?:\.\d+)?)/.exec(fragment ?? "");
  return found === null ? null : Number(found[1]);
}

/** The size in "|300" or "|300x200" of an embed, in pixels. */
export function sizeOf(
  alias: string | null,
): { width: number; height: number | null } | null {
  const found = /^\s*(\d+)(?:x(\d+))?\s*$/.exec(alias ?? "");
  if (found === null) return null;
  return {
    width: Number(found[1]),
    height: found[2] === undefined ? null : Number(found[2]),
  };
}
