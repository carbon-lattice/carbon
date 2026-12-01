import { useT } from "../i18n/i18n";
import { IconButton } from "../../ui/IconButton";
import { NewFolderIcon, NewNoteIcon } from "../../ui/icons";
import { treeControls } from "./tree-controls";
import type { TreeScope } from "./use-file-tree";

/**
 * The buttons above a tree that make a new note and a new folder, next to
 * the selection, as the items of its menu: the name is typed in the tree.
 */
export function TreeNewButtons({ scope }: { scope: TreeScope }) {
  const t = useT();
  const start = (what: "note" | "folder") =>
    treeControls.actions(scope)?.startNew(what);
  return (
    <>
      <IconButton
        label={t(scope === "drafts" ? "drafts.new" : "tree.newNote")}
        icon={NewNoteIcon}
        onClick={() => start("note")}
      />
      <IconButton
        label={t("tree.newFolder")}
        icon={NewFolderIcon}
        onClick={() => start("folder")}
      />
    </>
  );
}
