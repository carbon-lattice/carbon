import type { PropertyCount, PropertyNote, Vault } from "@carbon-lattice/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "../i18n/i18n";
import { errorText } from "../i18n/error-text";

export type PropertyListState =
  | { status: "loading" }
  | {
      status: "ready";
      properties: readonly PropertyCount[];
      /** The startup scan is still running: some may be missing. */
      partial: boolean;
    }
  | { status: "error"; message: string };

export type PropertyNotesState =
  | { status: "loading" }
  | { status: "ready"; notes: readonly PropertyNote[] }
  | { status: "error"; message: string };

export interface PropertiesView {
  list: PropertyListState;
  /** The property whose notes are listed, or `null`. */
  selected: string | null;
  select(key: string | null): void;
  /** The notes of `selected`, with their values; loading while none is. */
  notes: PropertyNotesState;
  /** The property whose new name is being typed, or `null`. */
  renaming: string | null;
  startRename(key: string): void;
  cancelRename(): void;
  /** Renames `key` to `name` in every note (`Properties.rename`). */
  commitRename(key: string, name: string): void;
  /**
   * The property that takes the focus once it is drawn: the one renamed,
   * after its field is gone. `null` once it has it.
   */
  focusKey: string | null;
  /** Called by the property once it took the focus. */
  focused(): void;
  /** What went wrong with the last rename, until dismissed. */
  renameError: string | null;
  dismissRenameError(): void;
}

/**
 * The properties of the vault, and the notes of the one picked, while
 * `enabled`: asked for only while the panel is shown, and asked again
 * whenever the index takes in a change, as the tags (`useTags`).
 */
export function useProperties(vault: Vault, enabled: boolean): PropertiesView {
  const t = useT();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  /**
   * A rename is writing notes one by one: the list is not asked for until
   * it is done. Then `round` grows and it is asked for again.
   */
  const busy = useRef(false);
  const [round, setRound] = useState(0);
  const [renameError, setRenameError] = useState<string | null>(null);
  const [list, setList] = useState<PropertyListState>({ status: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  // Kept with the key it is for: the notes of the one picked before are
  // not shown for this one.
  const [answer, setAnswer] = useState<{
    key: string;
    state: PropertyNotesState;
  } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    let asked = 0;
    const ask = () => {
      if (busy.current) return;
      // Only the latest answer counts: an older one may come in later.
      const request = ++asked;
      const fresh = () => current && request === asked;
      vault.properties.all().then(
        (properties) => {
          if (!fresh()) return;
          const partial = vault.indexStatus.state === "scanning";
          setList({ status: "ready", properties, partial });
        },
        (reason: unknown) => {
          if (fresh()) setList({ status: "error", message: errorText(reason) });
        },
      );
      if (selected === null) return;
      vault.properties.notes(selected).then(
        (notes) => {
          if (fresh())
            setAnswer({ key: selected, state: { status: "ready", notes } });
        },
        (reason: unknown) => {
          if (fresh()) {
            setAnswer({
              key: selected,
              state: { status: "error", message: errorText(reason) },
            });
          }
        },
      );
    };

    ask();
    const stops = [
      vault.on("index:progress", ask),
      vault.on("index:ready", ask),
      vault.on("index:updated", ask),
    ];
    return () => {
      current = false;
      for (const stop of stops) stop();
    };
  }, [vault, enabled, selected, round]);

  const commitRename = useCallback(
    (key: string, name: string) => {
      setRenaming(null);
      const next = name.trim();
      const valid = next !== "" && next !== "tags" && next !== "aliases";
      // The field is gone: the focus goes back to the property.
      setFocusKey(valid ? next : key);
      if (next === "" || next === key) return;
      setRenameError(null);
      busy.current = true;
      // Shown at once, before the notes are written; the counts are
      // guessed until the index answers.
      if (valid) {
        setList((old) =>
          old.status === "ready"
            ? { ...old, properties: renamedList(old.properties, key, next) }
            : old,
        );
        setSelected((current) => (current === key ? next : current));
        setAnswer((old) => (old?.key === key ? { ...old, key: next } : old));
      }
      const done = () => {
        busy.current = false;
        setRound((n) => n + 1);
      };
      vault.properties.rename(key, next).then(
        ({ failed }) => {
          if (failed.length > 0) {
            setRenameError(
              t("properties.renamePartial", { count: failed.length, key }),
            );
          }
          done();
        },
        (reason: unknown) => {
          setRenameError(
            t("properties.renameFailed", { key, reason: errorText(reason) }),
          );
          done();
        },
      );
    },
    [vault, t],
  );

  const cancelRename = useCallback(() => {
    setFocusKey(renaming);
    setRenaming(null);
  }, [renaming]);
  const focused = useCallback(() => setFocusKey(null), []);
  const dismissRenameError = useCallback(() => setRenameError(null), []);

  return {
    list,
    selected,
    select: setSelected,
    notes:
      selected !== null && answer?.key === selected
        ? answer.state
        : { status: "loading" },
    renaming,
    startRename: setRenaming,
    cancelRename,
    commitRename,
    focusKey,
    focused,
    renameError,
    dismissRenameError,
  };
}

/**
 * The list as it will be once `from` is renamed to `to`: one that the
 * new name joins gets the larger count, a guess until the index answers.
 */
function renamedList(
  list: readonly PropertyCount[],
  from: string,
  to: string,
): PropertyCount[] {
  const moved = list.find((property) => property.key === from);
  if (moved === undefined) return [...list];
  const rest = list.filter(
    (property) => property.key !== from && property.key !== to,
  );
  const joined = list.find((property) => property.key === to);
  return [
    ...rest,
    { key: to, count: Math.max(moved.count, joined?.count ?? 0) },
  ];
}
