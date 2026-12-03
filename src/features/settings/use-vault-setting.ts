import type { TreeNode, Vault } from "@carbon-lattice/core";
import { useCallback, useEffect, useState } from "react";
import { log } from "../log/log";

/**
 * A setting of the open vault, kept in its `.carbon/config.json`: `null`
 * until it is read, or with no vault. `read` and `write` are the methods
 * of the vault that keep it; `what` names it in the log.
 */
export function useVaultSetting<T>(
  vault: Vault | null,
  read: (vault: Vault) => Promise<T>,
  write: (vault: Vault, value: T) => Promise<void>,
  what: string,
): [T | null, (value: T) => void] {
  // With the vault it is of: another vault shows nothing until its own is
  // read.
  const [value, setValue] = useState<{ vault: Vault; value: T } | null>(null);

  useEffect(() => {
    if (vault === null) return;
    let stale = false;
    read(vault).then(
      (got) => !stale && setValue({ vault, value: got }),
      (reason: unknown) => log.error(`Could not read ${what}`, reason),
    );
    return () => {
      stale = true;
    };
    // `read` and `what` are the same for one use of the hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vault]);

  const set = useCallback(
    (next: T) => {
      if (vault === null) return;
      setValue({ vault, value: next });
      write(vault, next).catch((reason: unknown) => {
        log.error(`Could not save ${what}`, reason);
        // Shown as it is on disk again.
        void read(vault).then((got) => setValue({ vault, value: got }));
      });
    },
    // As above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vault],
  );

  return [value !== null && value.vault === vault ? value.value : null, set];
}

/** The folders and notes of a vault, by path, to pick one from. */
export interface VaultTree {
  folders: readonly string[];
  notes: readonly string[];
}

const EMPTY: VaultTree = { folders: [], notes: [] };

/** The folders and notes of the open vault, listed as it is shown. */
export function useVaultTree(vault: Vault | null): VaultTree {
  const [listed, setListed] = useState<{
    vault: Vault;
    tree: VaultTree;
  } | null>(null);
  useEffect(() => {
    if (vault === null) return;
    let stale = false;
    vault.tree().then(
      (tree) => !stale && setListed({ vault, tree: pathsOf(tree) }),
      (reason: unknown) => log.error("Could not list the folders", reason),
    );
    return () => {
      stale = true;
    };
  }, [vault]);
  return listed !== null && listed.vault === vault ? listed.tree : EMPTY;
}

/** Every folder and note in `tree`, by path, in the order of the tree. */
export function pathsOf(tree: readonly TreeNode[]): VaultTree {
  const folders: string[] = [];
  const notes: string[] = [];
  const walk = (nodes: readonly TreeNode[]) => {
    for (const node of nodes) {
      if (node.kind === "folder") {
        folders.push(node.path);
        walk(node.children);
      } else if (node.kind === "note") notes.push(node.path);
    }
  };
  walk(tree);
  return { folders, notes };
}
