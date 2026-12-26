import type { TreeNode, Vault } from "@carbon-lattice/core";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { openDialog, useDialog } from "../../../ui/dialog/open-dialog";
import { useCommands } from "../../commands/commands";
import { closeGraph } from "../../graph/use-graph-view";
import { useT } from "../../i18n/i18n";
import { log } from "../../log/log";
import { useWorkspace } from "../workspace";
import { layoutsEnabledPreference } from "./layout-options";
import { deleteLayout, saveLayout, useSavedLayouts } from "./layout-store";
import {
  onlyExisting,
  type PanelsLayout,
  type SavedLayout,
} from "./saved-layouts";

/** The command that opens the saved layouts, offered in the toolbar. */
export const OPEN_LAYOUTS = "layouts.open";

/** How the shell gives the panels as they are, and puts them so again. */
export interface PanelsAccess {
  read(): PanelsLayout;
  apply(panels: PanelsLayout): void;
}

export interface Layouts {
  isOpen: boolean;
  close(): void;
  list: readonly SavedLayout[];
  /** Saves the tabs and panels as they are now under `name`. */
  save(name: string): void;
  /** Puts a saved layout in place of the tabs and panels, and closes. */
  apply(layout: SavedLayout): void;
  remove(layout: SavedLayout): void;
}

/**
 * The saved layouts of the vault: their dialog, the command that opens it,
 * and one for each layout, which switches to it. None of them while the
 * module of layouts is off.
 */
export function useLayouts(vault: Vault, panels: PanelsAccess): Layouts {
  const t = useT();
  const { state, restore } = useWorkspace();
  const [isOpen, setOpen] = useDialog("layouts");
  const list = useSavedLayouts(vault.root);
  const enabled = layoutsEnabledPreference.use();
  // In a ref: it changes with every step a panel is dragged by, which must
  // not offer the commands anew, and a layout is applied to the panels as
  // they are by then.
  const latestPanels = useRef(panels);
  useEffect(() => {
    latestPanels.current = panels;
  }, [panels]);

  const apply = useCallback(
    (layout: SavedLayout) => {
      setOpen(false);
      // Its notes may have been deleted since.
      Promise.all([vault.tree(), vault.drafts()]).then(
        (trees) => {
          const existing = new Set(trees.flatMap(filesOf));
          closeGraph();
          restore(onlyExisting(layout.workspace, existing));
          latestPanels.current.apply(layout.panels);
        },
        (reason: unknown) => log.error("Could not open a layout", reason),
      );
    },
    [vault, restore, setOpen],
  );

  useCommands(
    useMemo(
      () =>
        !enabled
          ? []
          : [
              {
                id: OPEN_LAYOUTS,
                title: t("layouts.open"),
                run: () => openDialog("layouts"),
              },
              ...list.map((layout) => ({
                id: `layouts.apply:${layout.id}`,
                title: t("layouts.apply", { name: layout.name }),
                run: () => apply(layout),
              })),
            ],
      [t, list, apply, enabled],
    ),
  );

  return {
    isOpen: isOpen && enabled,
    close: () => setOpen(false),
    list,
    save: (name) => saveLayout(vault.root, name, state, panels.read()),
    apply,
    remove: (layout) => deleteLayout(vault.root, layout.id),
  };
}

/** The paths of the files in `nodes` and their folders. */
function filesOf(nodes: readonly TreeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.kind === "folder" ? filesOf(node.children) : [node.path],
  );
}
