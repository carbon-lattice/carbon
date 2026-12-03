import { useCallback, useState } from "react";

/**
 * What the sidebar shows, each by its button of the toolbar: the tabs of
 * the open notes among them. Search is a dialog of its own.
 */
export type SidebarView =
  "tabs" | "files" | "bookmarks" | "tags" | "properties" | "drafts" | "trash";

export interface SidebarViewState {
  view: SidebarView;
  show(view: SidebarView): void;
}

/** Which view the sidebar shows. */
export function useSidebarView(): SidebarViewState {
  const [view, setView] = useState<SidebarView>("files");
  const show = useCallback((next: SidebarView) => setView(next), []);
  return { view, show };
}
