import type { EditorView } from "@codemirror/view";
import { useMemo } from "react";
import { useCommands, type Command } from "../../commands/commands";
import { useT } from "../../i18n/i18n";
import { SHORTCUTS, type ShortcutId } from "../../shortcuts/shortcuts";
import { toggleComment } from "./comments";
import { type FormatCommand } from "./formatting";
import {
  setHeading,
  toggleBulletList,
  toggleCodeBlock,
  toggleOrderedList,
  toggleQuote,
  toggleTaskList,
} from "./block-format";
import {
  clearFormatting,
  toggleBold,
  toggleHighlight,
  toggleInlineCode,
  toggleItalic,
  toggleStrikethrough,
  toggleSubscript,
  toggleSuperscript,
} from "./inline-marks";
import { insertLink, insertWikiLink } from "./insert-links";

/** The formatting commands, by the id of their shortcut. */
const FORMATS: readonly [ShortcutId, FormatCommand][] = [
  ["editor.bold", toggleBold],
  ["editor.italic", toggleItalic],
  ["editor.strikethrough", toggleStrikethrough],
  ["editor.highlight", toggleHighlight],
  ["editor.inlineCode", toggleInlineCode],
  ["editor.subscript", toggleSubscript],
  ["editor.superscript", toggleSuperscript],
  ["editor.clearFormatting", clearFormatting],
  ["editor.insertLink", insertLink],
  ["editor.insertWikiLink", insertWikiLink],
  ["editor.comment", toggleComment],
  ["editor.heading1", setHeading(1)],
  ["editor.heading2", setHeading(2)],
  ["editor.heading3", setHeading(3)],
  ["editor.heading4", setHeading(4)],
  ["editor.heading5", setHeading(5)],
  ["editor.heading6", setHeading(6)],
  ["editor.bulletList", toggleBulletList],
  ["editor.orderedList", toggleOrderedList],
  ["editor.taskList", toggleTaskList],
  ["editor.quote", toggleQuote],
  ["editor.codeBlock", toggleCodeBlock],
];

/**
 * The formatting of the note of the active pane as commands of the
 * palette, while it can be edited: "Format: Bold" and the others, named
 * as their shortcuts in the settings, whose keys run them
 * (`useCommandShortcuts`): Ctrl+B, Ctrl+I, Ctrl+K and Ctrl+/ by default,
 * as in Obsidian.
 */
export function useFormatCommands(
  view: () => EditorView | null,
  active: boolean,
  readOnly: boolean,
): void {
  const t = useT();
  const offered = active && !readOnly;
  useCommands(
    useMemo((): Command[] => {
      if (!offered) return [];
      return FORMATS.map(([id, format]) => {
        const shortcut = SHORTCUTS.find((s) => s.id === id);
        const name =
          shortcut === undefined
            ? id
            : t(
                shortcut.label,
                "params" in shortcut ? shortcut.params : undefined,
              );
        return {
          id,
          title: t("format.command", { name }),
          run: () => {
            const editor = view();
            const spec = editor && format(editor.state);
            if (!editor || !spec) return;
            editor.dispatch(spec);
            editor.focus();
          },
        };
      });
    }, [offered, t, view]),
  );
}
