import { useEffect, useRef } from "react";
import { openDialogId } from "../../ui/dialog/open-dialog";
import { useCommandList } from "../commands/commands";
import { COMMAND_SHORTCUTS, matchesShortcut } from "./shortcuts";

/**
 * Runs the commands of the palette by their shortcuts (`COMMAND_SHORTCUTS`)
 * while they are offered, as formatting the note of the active pane. Not
 * while a dialog is open, nor from a field of text of its own, as the name
 * of a note: the keys are its. One that acts on the text of a note only
 * from that text, not from a cell of a table drawn in it, which has an
 * editor of its own. Mount it once, while a vault is open.
 */
export function useCommandShortcuts(): void {
  const commands = useCommandList();
  const latest = useRef(commands);
  useEffect(() => {
    latest.current = commands;
  }, [commands]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (openDialogId() !== null) return;
      const target = event.target instanceof Element ? event.target : null;
      const editor = target?.closest(".cm-editor") ?? null;
      const inNote =
        editor !== null && editor.parentElement?.closest(".cm-editor") == null;
      if (!inNote && target !== null && ownsKeys(target)) return;
      const hit = COMMAND_SHORTCUTS.find(({ id }) =>
        matchesShortcut(event, id),
      );
      if (hit === undefined || (hit.inNote && !inNote)) return;
      const command = latest.current.find(({ id }) => id === hit.id);
      if (command === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      command.run();
    }
    // Capture: before the editor takes the keys for its own commands, as
    // Mod+I for selecting the parent node.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);
}

/** Whether `element` takes text typed into it, as a field. */
export function ownsKeys(element: Element): boolean {
  return (
    element.closest("input, textarea, select, [contenteditable='true']") !==
    null
  );
}
