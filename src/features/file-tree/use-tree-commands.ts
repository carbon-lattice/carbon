import { useEffect, useMemo, useRef } from "react";
import { type TreeScope } from "./tree-rows";
import { useCommands } from "../commands/commands";
import { treeControls } from "./tree-controls";
import { useT } from "../i18n/i18n";
import type { FileTree } from "./use-file-tree";

/**
 * What a file tree offers outside itself: its state and actions to the
 * buttons above it (`treeControls`), and to the palette "New folder", or
 * "New draft" for the drafts, which first makes the tree visible.
 */
export function useTreeCommands(
  tree: FileTree,
  scope: TreeScope,
  onReveal?: () => void,
): void {
  const t = useT();
  // For the buttons above the tree, which make new things in it and open
  // or close all its folders.
  useEffect(() => {
    treeControls.publish(
      scope,
      { hasFolders: tree.hasFolders, anyOpen: tree.anyExpanded },
      {
        setAllExpanded: tree.setAllExpanded,
        startNew: tree.startNew,
        remember: tree.remember,
      },
    );
  });
  useEffect(() => () => treeControls.withdraw(scope), [scope]);
  // The latest, so the commands stay the same while the tree changes.
  const startNewRef = useRef(tree.startNew);
  useEffect(() => {
    startNewRef.current = tree.startNew;
  });
  useCommands(
    useMemo(
      () => [
        scope === "drafts"
          ? {
              id: "drafts.new",
              title: t("drafts.new"),
              run: () => {
                onReveal?.();
                startNewRef.current("note");
              },
            }
          : {
              id: "fileTree.newFolder",
              title: t("tree.newFolder"),
              run: () => {
                onReveal?.();
                startNewRef.current("folder");
              },
            },
      ],
      [t, onReveal, scope],
    ),
  );
}
