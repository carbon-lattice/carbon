import { useMemo } from "react";
import { toolbarPreference } from "../../../features/settings/toolbar";
import type { PanelsAccess } from "../../../features/workspace/layouts/use-layouts";
import { isRightPanelView, type RightPanel } from "../right-panel/use-panels";
import type { Sidebar } from "../sidebar/use-sidebar";
import {
  isSidebarView,
  type SidebarViewState,
} from "../sidebar/use-sidebar-view";

/** The toolbar and the side panels, for the saved layouts to keep and set. */
export function usePanelsAccess(
  sidebar: Sidebar,
  sidebarView: SidebarViewState,
  right: RightPanel,
): PanelsAccess {
  return useMemo(
    () => ({
      read: () => ({
        toolbar: toolbarPreference.get(),
        left: {
          open: !sidebar.collapsed,
          width: sidebar.fraction,
          view: sidebarView.view,
        },
        right: {
          open: right.open,
          width: right.width.fraction,
          view: right.view,
        },
      }),
      apply: (panels) => {
        toolbarPreference.set(panels.toolbar);
        sidebar.resize(panels.left.width);
        if (panels.left.open === sidebar.collapsed) sidebar.toggle();
        if (isSidebarView(panels.left.view)) sidebarView.show(panels.left.view);
        right.width.resize(panels.right.width);
        // Shown first, also to be shut: it keeps the view for later.
        right.show(
          isRightPanelView(panels.right.view) ? panels.right.view : right.view,
        );
        if (!panels.right.open) right.close();
      },
    }),
    [sidebar, sidebarView, right],
  );
}
