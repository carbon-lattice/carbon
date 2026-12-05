import type { TextRange } from "@carbon-lattice/core";
import fuzzysort from "fuzzysort";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useT } from "../i18n/i18n";
import { useDialog } from "../../ui/dialog/open-dialog";
import {
  matchesShortcut,
  useCommandShortcutLabels,
  useShortcutLabel,
} from "../shortcuts/shortcuts";
import { useCommandList, useCommands, type Command } from "./commands";
import { rangesOf } from "../../lib/ranges";

/** The command that opens the palette, offered elsewhere, not in it. */
export const OPEN_PALETTE = "palette.open";

/** A command the palette shows, with the letters that matched. */
export interface PaletteItem {
  command: Command;
  matches: TextRange[];
}

export interface CommandPalette {
  isOpen: boolean;
  close(): void;
  query: string;
  setQuery(query: string): void;
  /** Every command while nothing is typed, else the ones that match. */
  items: readonly PaletteItem[];
  selected: number;
  select(index: number): void;
  /** Closes the palette, then runs the command. */
  run(command: Command): void;
}

/**
 * The command palette: Ctrl+P (Cmd+P on a Mac) opens it, typing narrows
 * the commands fuzzily by title, as the quick switcher narrows notes.
 */
export function useCommandPalette(): CommandPalette {
  const t = useT();
  const all = useCommandList();
  // A command with a shortcut of the settings shows its keys.
  const labels = useCommandShortcutLabels();
  const commands = useMemo(
    () =>
      all
        .filter((command) => command.id !== OPEN_PALETTE)
        .map((command) =>
          command.shortcut === undefined && labels.has(command.id)
            ? { ...command, shortcut: labels.get(command.id) }
            : command,
        ),
    [all, labels],
  );
  const [isOpen, setOpen] = useDialog("palette");
  const shortcut = useShortcutLabel("palette.open");
  const [query, setQueryState] = useState("");
  const [selected, select] = useState(0);

  const setQuery = useCallback((next: string) => {
    setQueryState(next);
    select(0);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, [setOpen, setQuery]);

  // Empty each time: another dialog may have closed it, not `close`.
  const show = useCallback(() => {
    setQuery("");
    setOpen(true);
  }, [setOpen, setQuery]);

  // For places that offer it, such as the area where no note is open.
  useCommands(
    useMemo(
      () => [
        {
          id: OPEN_PALETTE,
          title: t("palette.open"),
          shortcut,
          run: show,
        },
      ],
      [t, show, shortcut],
    ),
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!matchesShortcut(event, "palette.open")) return;
      show();
      // Not the browser's "print", nor the editor's use of the key.
      event.preventDefault();
      event.stopPropagation();
    }
    // Capture: the shortcut is taken before the focused element sees it.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [show]);

  const items = useMemo(() => {
    if (query.trim() === "") {
      return commands.map((command) => ({ command, matches: [] }));
    }
    return fuzzysort
      .go(query, commands, { key: "title", threshold: 0, limit: 0 })
      .map((result) => ({
        command: result.obj,
        matches: rangesOf(result.indexes),
      }));
  }, [commands, query]);

  const run = useCallback(
    (command: Command) => {
      close();
      // After the dialog is gone and has given the focus back: a command
      // that moves the focus, such as "Find in note", keeps it.
      setTimeout(() => command.run(), 0);
    },
    [close],
  );

  return { isOpen, close, query, setQuery, items, selected, select, run };
}
