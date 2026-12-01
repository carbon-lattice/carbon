import { useT } from "../i18n/i18n";
import { IconButton } from "../../ui/IconButton";
import { ChevronsApartIcon, ChevronsTogetherIcon } from "../../ui/icons";
import { treeControls } from "./tree-controls";
import type { TreeScope } from "./use-file-tree";

/**
 * The button beside the sort of a tree that closes all its folders when
 * one is open, and otherwise opens them all. Greyed out in a tree with
 * no folders.
 */
export function TreeFoldButton({ scope }: { scope: TreeScope }) {
  const t = useT();
  const { hasFolders, anyOpen } = treeControls.use(scope);
  return (
    <IconButton
      label={t(anyOpen ? "tree.collapseAll" : "tree.expandAll")}
      icon={anyOpen ? ChevronsTogetherIcon : ChevronsApartIcon}
      disabled={!hasFolders}
      onClick={() => treeControls.actions(scope)?.setAllExpanded(!anyOpen)}
    />
  );
}
