import type { NotePath } from "../types";
import { CARBON_FOLDER, folderOf, normalizePath } from "./path";

/**
 * Where a new note goes when no folder is chosen for it, a setting of the
 * vault: its root; a folder of it (`folder`, from the root: "/" or "" is
 * the root itself); or the folder of the note open when it is made.
 */
export type NewNoteLocation =
  | { kind: "root" }
  | { kind: "folder"; folder: string }
  | { kind: "noteFolder" };

/** Where new notes go until it is set: the vault root. */
export const DEFAULT_NEW_NOTE_LOCATION: NewNoteLocation = { kind: "root" };

/** The key of the location in `.carbon/config.json`. */
export const NEW_NOTES_KEY = "newNotes";

/**
 * The folder, relative to the vault root ("" for the root), where a new
 * note goes by `location`, made while the note `current` is open. Without
 * one, or with a draft open (ADR-031), a note that goes beside it goes to
 * the root; a folder that would climb out of the vault is the root too.
 */
export function newNoteFolder(
  location: NewNoteLocation,
  current?: NotePath | null,
): string {
  switch (location.kind) {
    case "root":
      return "";
    case "folder":
      return normalizePath(location.folder) ?? "";
    case "noteFolder":
      return current == null || current.startsWith(`${CARBON_FOLDER}/`)
        ? ""
        : folderOf(current);
  }
}

/**
 * The path of a new note `name` (as "Idea.md") in `folder`. A name with
 * folders of its own, as "projects/Idea.md", stays as it is: those were
 * chosen for it.
 */
export function placeNewNote(name: NotePath, folder: string): NotePath {
  return name.includes("/") || folder === "" ? name : `${folder}/${name}`;
}

/** A location as stored, or `null` if it is not one. */
export function parseNewNoteLocation(value: unknown): NewNoteLocation | null {
  if (typeof value !== "object" || value === null) return null;
  const { kind, folder } = value as { kind?: unknown; folder?: unknown };
  if (kind === "root" || kind === "noteFolder") return { kind };
  if (kind === "folder" && typeof folder === "string") return { kind, folder };
  return null;
}
