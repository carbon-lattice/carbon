import {
  ATTACHMENTS_FOLDER,
  type AttachmentLocation,
  type TreeNode,
  type Vault,
} from "@carbon-lattice/core";
import { useCallback, useEffect, useState } from "react";
import { log } from "../log/log";

/** How a location is chosen in the settings, its folder apart. */
export type AttachmentPlace = AttachmentLocation["kind"];

export const ATTACHMENT_PLACES = [
  "root",
  "folder",
  "noteFolder",
  "noteSubfolder",
] as const satisfies readonly AttachmentPlace[];

export interface AttachmentLocationState {
  /** Where new attachments go; `null` until it is read, or with no vault. */
  location: AttachmentLocation | null;
  /** The folders of the vault, by path, to pick one from. */
  folders: readonly string[];
  set(location: AttachmentLocation): void;
}

/**
 * Where new attachments of the open vault go, a setting of the vault kept
 * in its `.carbon/config.json`, and the folders it may be set to.
 */
export function useAttachmentLocation(
  vault: Vault | null,
): AttachmentLocationState {
  // Each read with the vault it is of: another vault shows nothing until
  // its own is read.
  const [read, setRead] = useState<{
    vault: Vault;
    location: AttachmentLocation;
  } | null>(null);
  const [listed, setListed] = useState<{
    vault: Vault;
    folders: readonly string[];
  } | null>(null);

  useEffect(() => {
    if (vault === null) return;
    let stale = false;
    vault.attachments.location().then(
      (location) => !stale && setRead({ vault, location }),
      (reason: unknown) =>
        log.error("Could not read where attachments go", reason),
    );
    vault.tree().then(
      (tree) => !stale && setListed({ vault, folders: foldersOf(tree) }),
      (reason: unknown) => log.error("Could not list the folders", reason),
    );
    return () => {
      stale = true;
    };
  }, [vault]);

  const set = useCallback(
    (next: AttachmentLocation) => {
      if (vault === null) return;
      setRead({ vault, location: next });
      vault.attachments.setLocation(next).catch((reason: unknown) => {
        log.error("Could not save where attachments go", reason);
        // Shown as it is on disk again.
        void vault.attachments
          .location()
          .then((location) => setRead({ vault, location }));
      });
    },
    [vault],
  );

  const location = read !== null && read.vault === vault ? read.location : null;
  const folders =
    listed !== null && listed.vault === vault ? listed.folders : [];
  return { location, folders, set };
}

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

/** Every folder in `tree`, by path, in the order of the tree. */
export function foldersOf(tree: readonly TreeNode[]): string[] {
  const found: string[] = [];
  const walk = (nodes: readonly TreeNode[]) => {
    for (const node of nodes) {
      if (node.kind !== "folder") continue;
      found.push(node.path);
      walk(node.children);
    }
  };
  walk(tree);
  return found;
}
