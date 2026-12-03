import {
  ATTACHMENTS_FOLDER,
  type AttachmentLocation,
} from "@carbon-lattice/core";

/** How a location is chosen in the settings, its folder apart. */
export type AttachmentPlace = AttachmentLocation["kind"];

export const ATTACHMENT_PLACES = [
  "root",
  "folder",
  "noteFolder",
  "noteSubfolder",
] as const satisfies readonly AttachmentPlace[];

/**
 * The location for `place`, keeping the folder of `from` where both have
 * one: switching between a folder and a subfolder keeps its name.
 */
export function locationFor(
  place: AttachmentPlace,
  from: AttachmentLocation,
): AttachmentLocation {
  const folder = "folder" in from ? from.folder : ATTACHMENTS_FOLDER;
  return place === "folder" || place === "noteSubfolder"
    ? { kind: place, folder }
    : { kind: place };
}
