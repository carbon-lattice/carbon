import { useCallback, useState } from "react";

/**
 * What the sidebar shows, each by its button of the toolbar. Search is a
 * dialog of its own.
 */
const VIEWS = [
  "files",
  "bookmarks",
  "tags",
  "properties",
  "drafts",
  "trash",
] as const;
export type SidebarView = (typeof VIEWS)[number];

export function isSidebarView(value: string): value is SidebarView {
  return (VIEWS as readonly string[]).includes(value);
}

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
