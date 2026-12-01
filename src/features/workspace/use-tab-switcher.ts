import type { TitleHit, Vault } from "@carbon/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useCommands } from "../commands/commands";
import { useDialog } from "../../ui/dialog/open-dialog";
import { useT } from "../i18n/i18n";
import { matchesShortcut, useShortcutLabel } from "../shortcuts/shortcuts";
import { entryLabel } from "../vault/place";
import { useWorkspace, type TabInfo } from "./workspace";

/** How many notes not open yet are offered, below the tabs. */
const NOTE_LIMIT = 8;

/** A row of the tab switcher. */
export type TabSwitcherRow =
  /** An open tab, of the pane at `pane`. */
  | { kind: "tab"; tab: TabInfo; pane: number; shown: boolean }
  /** A note not open in any tab, to open in a new one. */
  | { kind: "note"; hit: TitleHit };

export interface TabSwitcher {
  isOpen: boolean;
  close(): void;
  query: string;
  setQuery(query: string): void;
  /** The tabs that match, then the notes to open in a new tab. */
  rows: readonly TabSwitcherRow[];
  /** Whether there are two panes: the tabs say which pane they are in. */
  split: boolean;
  selected: number;
  select(index: number): void;
  /** Goes to the row: shows the tab, or opens the note in a new tab. */
  activate(index: number): void;
  /** Closes the tab of the row, if it is one; the switcher stays open. */
  closeRow(index: number): void;
}

/** Whether every word of `query` is in the name or the path of `tab`. */
function tabMatches(tab: TabInfo, words: readonly string[]): boolean {
  const text = `${entryLabel(tab.path)} ${tab.path}`.toLowerCase();
  return words.every((word) => text.includes(word));
}

/**
 * The tab switcher: Ctrl+I (Cmd+I on a Mac) opens a dialog of the open
 * tabs, as the quick switcher is of the notes, to go to one, close one,
 * or open a note in a new tab. Typing narrows the tabs, and offers the
 * notes that are not open yet.
 */
export function useTabSwitcher(vault: Vault): TabSwitcher {
  const t = useT();
  const [isOpen, setOpen] = useDialog("tabs");
  const shortcut = useShortcutLabel("tabs.open");
  const { panes, activePane, open, activateTab, closeTab } = useWorkspace();
  const [query, setQueryState] = useState("");
  const [answer, setAnswer] = useState<{
    query: string;
    hits: readonly TitleHit[];
  }>({ query: "", hits: [] });
  const [selected, select] = useState(0);

  const setQuery = useCallback((next: string) => {
    setQueryState(next);
    select(0);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, [setOpen, setQuery]);

  const show = useCallback(() => {
    setQuery("");
    setOpen(true);
  }, [setOpen, setQuery]);

  useCommands(
    useMemo(
      () => [
        {
          id: "tabs.open",
          title: t("tabSwitcher.open"),
          shortcut,
          run: show,
        },
      ],
      [t, show, shortcut],
    ),
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!matchesShortcut(event, "tabs.open")) return;
      show();
      // Not the editor's use of the key.
      event.preventDefault();
      event.stopPropagation();
    }
    // Capture: the shortcut is taken before the focused element sees it.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [show]);

  const trimmed = query.trim();
  useEffect(() => {
    if (!isOpen || trimmed === "") return;
    let current = true;
    vault.search.titles(trimmed, { recent: [] }).then(
      (hits) => {
        if (current) setAnswer({ query: trimmed, hits });
      },
      () => {
        if (current) setAnswer({ query: trimmed, hits: [] });
      },
    );
    return () => {
      current = false;
    };
  }, [vault, isOpen, trimmed]);

  const rows = useMemo<TabSwitcherRow[]>(() => {
    const words = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
    // The pane worked in first.
    const order = panes
      .map((pane, index) => ({ pane, index }))
      .sort((a, b) =>
        a.index === activePane ? -1 : b.index === activePane ? 1 : 0,
      );
    const tabs: TabSwitcherRow[] = order.flatMap(({ pane, index }) =>
      pane.tabs
        .filter((tab) => tabMatches(tab, words))
        .map((tab) => ({
          kind: "tab" as const,
          tab,
          pane: index,
          shown: tab.id === pane.activeTabId,
        })),
    );
    // Until the notes for this query come, none: not those of an older one.
    if (trimmed === "" || answer.query !== trimmed) return tabs;
    const opened = new Set(
      panes.flatMap((pane) => pane.tabs.map((tab) => tab.path.toLowerCase())),
    );
    const notes: TabSwitcherRow[] = answer.hits
      .filter((hit) => !opened.has(hit.path.toLowerCase()))
      .slice(0, NOTE_LIMIT)
      .map((hit) => ({ kind: "note" as const, hit }));
    return [...tabs, ...notes];
  }, [panes, activePane, trimmed, answer]);

  // A row closed or gone: the selection stays on the rows there are.
  const chosen = Math.max(0, Math.min(selected, rows.length - 1));

  const activate = useCallback(
    (index: number) => {
      const row = rows[index];
      if (row === undefined) return;
      if (row.kind === "tab") activateTab(row.tab.id);
      else open(row.hit.path, { target: "newTab" });
      close();
    },
    [rows, activateTab, open, close],
  );

  const closeRow = useCallback(
    (index: number) => {
      const row = rows[index];
      if (row?.kind === "tab") closeTab(row.tab.id);
    },
    [rows, closeTab],
  );

  return {
    isOpen,
    close,
    query,
    setQuery,
    rows,
    split: panes.length > 1,
    selected: chosen,
    select,
    activate,
    closeRow,
  };
}
