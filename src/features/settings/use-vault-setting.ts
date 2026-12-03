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

/** The folders of the open vault, by path, to pick one from. */
export function useVaultFolders(vault: Vault | null): readonly string[] {
  const [listed, setListed] = useState<{
    vault: Vault;
    folders: readonly string[];
  } | null>(null);
  useEffect(() => {
    if (vault === null) return;
    let stale = false;
    vault.tree().then(
      (tree) => !stale && setListed({ vault, folders: foldersOf(tree) }),
      (reason: unknown) => log.error("Could not list the folders", reason),
    );
    return () => {
      stale = true;
    };
  }, [vault]);
  return listed !== null && listed.vault === vault ? listed.folders : [];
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
