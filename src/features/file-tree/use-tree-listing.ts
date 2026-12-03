import type { FileTimes, TreeNode, Vault } from "@carbon-lattice/core";
import { useEffect, useMemo, useState } from "react";
import { errorText } from "../i18n/error-text";
import { sortTree, treeSortPreference } from "./tree-sort";
import type { TreeScope } from "./tree-rows";

/**
 * The tree of the vault, or of its drafts, in the order picked
 * (`treeSortPreference`): listed again whenever the vault changes, here
 * or outside, with the times of the files for a sort by them. `null`
 * until it is first listed; a listing that fails is told to `onError`.
 */
export function useTreeListing(
  vault: Vault,
  scope: TreeScope,
  onError: (message: string) => void,
): TreeNode[] | null {
  /** The tree as the vault lists it, by name. */
  const [listed, setTree] = useState<TreeNode[] | null>(null);
  const sort = treeSortPreference.use();
  /** When the files were made and changed, for a sort by time. */
  const [times, setTimes] = useState<ReadonlyMap<string, FileTimes>>(
    () => new Map(),
  );
  /** The tree in the order picked (`treeSortPreference`), as it is shown. */
  const tree = useMemo(
    () => (listed === null ? null : sortTree(listed, sort, times)),
    [listed, sort, times],
  );
  /** Raised to list the vault again: after a change, here or outside. */
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const reload = () => setVersion((v) => v + 1);
    // "tree" is this app changing the vault, from the tree or from the
    // editor saving an attachment; "changed" is everyone else.
    const stopOwn = vault.on("tree", reload);
    const stopOutside = vault.on("changed", reload);
    return () => {
      stopOwn();
      stopOutside();
    };
  }, [vault]);

  useEffect(() => {
    // An older listing must not replace a newer one.
    let stale = false;
    (scope === "drafts" ? vault.drafts() : vault.tree()).then(
      (nodes) => {
        if (!stale) setTree(nodes);
      },
      (reason: unknown) => {
        if (!stale) onError(errorText(reason));
      },
    );
    return () => {
      stale = true;
    };
  }, [vault, scope, version, onError]);

  // The times, for a sort by them: asked for again as the vault changes.
  useEffect(() => {
    if (sort.startsWith("name")) return;
    let stale = false;
    vault.fileTimes(scope === "drafts").then(
      (found) => {
        if (!stale) setTimes(found);
      },
      // Without them the files keep the order of their names.
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [vault, scope, version, sort]);

  return tree;
}
