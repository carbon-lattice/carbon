import type { NotePath, TextRange, Vault } from "@carbon-lattice/core";
import fuzzysort from "fuzzysort";
import { useCallback, useEffect, useMemo, useState } from "react";
import { isWithin } from "../../lib/paths";
import { openDialog, useDialog } from "../../ui/dialog/open-dialog";
import { log } from "../log/log";
import { pathsOf } from "../settings/use-vault-setting";
import { rangesOf } from "../../lib/ranges";

/** What is done with the template picked: the one asked for last. */
let onPick: ((template: NotePath) => void) | null = null;

/**
 * Opens the list of templates; `pick` gets the path of the one picked,
 * not called if the list is closed without one.
 */
export function pickTemplate(pick: (template: NotePath) => void): void {
  onPick = pick;
  openDialog("templates");
}

/** A template in the list: its path, its name from the folder of them. */
export interface TemplateItem {
  path: NotePath;
  name: string;
  /** The letters of the name that matched what is typed. */
  matches: TextRange[];
}

export interface TemplatePicker {
  isOpen: boolean;
  close(): void;
  query: string;
  setQuery(query: string): void;
  /** `null` while the templates are read. */
  items: readonly TemplateItem[] | null;
  /** The folder of the templates, from the root ("" for the root). */
  folder: string;
  selected: number;
  select(index: number): void;
  /** Closes the list, then does with the template what was asked. */
  pick(item: TemplateItem): void;
}

/**
 * The list of templates that `pickTemplate` opens: the notes of their
 * folder, read each time it opens, narrowed fuzzily by name as typed.
 */
export function useTemplatePicker(vault: Vault): TemplatePicker {
  const [isOpen, setOpen] = useDialog("templates");
  const [query, setQueryState] = useState("");
  const [selected, select] = useState(0);
  const [listed, setListed] = useState<{
    folder: string;
    templates: { path: NotePath; name: string }[];
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let stale = false;
    Promise.all([vault.templates.folder(), vault.tree()]).then(
      ([folder, tree]) => {
        if (stale) return;
        const templates = pathsOf(tree)
          .notes.filter((path) => isWithin(path, folder))
          .map((path) => ({ path, name: nameIn(folder, path) }));
        setListed({ folder, templates });
      },
      (reason: unknown) => log.error("Could not list the templates", reason),
    );
    return () => {
      stale = true;
    };
  }, [isOpen, vault]);

  const setQuery = useCallback((next: string) => {
    setQueryState(next);
    select(0);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setListed(null);
  }, [setOpen, setQuery]);

  const items = useMemo(() => {
    if (listed === null) return null;
    if (query.trim() === "") {
      return listed.templates.map((template) => ({
        ...template,
        matches: [],
      }));
    }
    return fuzzysort
      .go(query, listed.templates, { key: "name", threshold: 0, limit: 0 })
      .map((result) => ({
        ...result.obj,
        matches: rangesOf(result.indexes),
      }));
  }, [listed, query]);

  const pick = useCallback(
    (item: TemplateItem) => {
      const run = onPick;
      onPick = null;
      close();
      // After the dialog has given the focus back, so the editor keeps it.
      setTimeout(() => run?.(item.path), 0);
    },
    [close],
  );

  return {
    isOpen,
    close,
    query,
    setQuery,
    items,
    folder: listed?.folder ?? "",
    selected,
    select,
    pick,
  };
}

/** The name of a template from its folder, without ".md". */
function nameIn(folder: string, path: NotePath): string {
  const inner = folder === "" ? path : path.slice(folder.length + 1);
  return inner.replace(/\.md$/i, "");
}
