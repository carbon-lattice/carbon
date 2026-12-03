import { useT } from "../i18n/i18n";
import { useVaultSession } from "../vault/vault-session";
import { useWorkspace } from "../workspace/workspace";
import { IconButton } from "../../ui/IconButton";
import { NewFolderIcon, NewNoteIcon } from "../../ui/icons";
import { treeControls } from "./tree-controls";
import type { TreeScope } from "./tree-rows";

/**
 * The buttons above a tree that make a new note and a new folder: the
 * name is typed in the tree. A new folder goes next to the selection, as
 * from the menu of the tree; a new note of the vault where new notes go,
 * a setting of the vault (`Notes.newNoteFolder`), for the note open now.
 * A draft goes among the drafts.
 */
export function TreeNewButtons({ scope }: { scope: TreeScope }) {
  const t = useT();
  const { vault } = useVaultSession();
  const { path: current } = useWorkspace();
  const start = (what: "note" | "folder") =>
    treeControls.actions(scope)?.startNew(what);
  const startNote = () => {
    if (scope !== "vault" || vault === null) {
      start("note");
      return;
    }
    vault.notes.newNoteFolder(current).then(
      (folder) => treeControls.actions(scope)?.startNew("note", folder),
      () => start("note"),
    );
  };
  return (
    <>
      <IconButton
        label={t(scope === "drafts" ? "drafts.new" : "tree.newNote")}
        icon={NewNoteIcon}
        onClick={startNote}
      />
      <IconButton
        label={t("tree.newFolder")}
        icon={NewFolderIcon}
        onClick={() => start("folder")}
      />
    </>
  );
}
