import {
  fillFields,
  formatDate,
  insertTemplate,
  type NotePath,
  type Vault,
} from "@carbon-lattice/core";
import type { EditorView } from "@codemirror/view";
import { useMemo } from "react";
import { useCommands, type Command } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { log } from "../log/log";
import { templatesEnabledPreference } from "./template-options";
import { pickTemplate } from "./use-template-picker";

/**
 * The commands of templates for the note of the active pane, in the
 * command palette while it can be edited and the module of templates is
 * on:
 *
 * - "Insert template": the template picked from the list goes in place
 *   of the selection, its fields filled in for this note and its
 *   frontmatter merged into the note's (`insertTemplate`), the cursor at
 *   its `{{cursor}}` or after it. A note as yet untouched, with only the
 *   text a new note starts with, takes the template in its place.
 * - "Insert current date" and "Insert current time", in the formats of
 *   the settings of templates.
 * - "Fill in fields in this note": its own `{{date}}`, `{{time}}`,
 *   `{{title}}` and `{{cursor}}`, as of a template (`fillFields`).
 */
export function useTemplateCommands(
  vault: Vault,
  path: NotePath,
  view: () => EditorView | null,
  active: boolean,
  readOnly: boolean,
): void {
  const t = useT();
  const enabled = templatesEnabledPreference.use();
  const offered = enabled && active && !readOnly;
  useCommands(
    useMemo((): Command[] => {
      if (!offered) return [];
      /** Does `edit` to the editor once the settings are read. */
      const withSettings =
        (
          what: string,
          edit: (
            editor: EditorView,
            settings: Awaited<ReturnType<Vault["templates"]["settings"]>>,
          ) => void,
        ) =>
        () => {
          vault.templates.settings().then(
            (settings) => {
              const editor = view();
              if (editor === null) return;
              edit(editor, settings);
              editor.focus();
            },
            (reason: unknown) => log.error(`Could not ${what}`, reason),
          );
        };
      const insertNow = (format: "dateFormat" | "timeFormat") =>
        withSettings("insert the date", (editor, settings) => {
          const text = formatDate(settings[format], new Date());
          editor.dispatch(editor.state.replaceSelection(text), {
            scrollIntoView: true,
            userEvent: "input",
          });
        });
      return [
        {
          id: "templates.insert",
          title: t("templates.insert"),
          run: () =>
            pickTemplate((template) => {
              vault.templates.render(template, path, new Date()).then(
                (text) => {
                  const editor = view();
                  if (editor === null) return;
                  const { from, to } = editor.state.selection.main;
                  const { changes, cursor } = insertTemplate(
                    editor.state.doc.toString(),
                    from,
                    to,
                    text,
                    vault.notes.startText(path),
                  );
                  editor.dispatch({
                    changes,
                    selection: { anchor: cursor },
                    scrollIntoView: true,
                    userEvent: "input.paste",
                  });
                  editor.focus();
                },
                (reason: unknown) =>
                  log.error("Could not insert the template", reason),
              );
            }),
        },
        {
          id: "templates.insertDate",
          title: t("templates.insertDate"),
          run: insertNow("dateFormat"),
        },
        {
          id: "templates.insertTime",
          title: t("templates.insertTime"),
          run: insertNow("timeFormat"),
        },
        {
          id: "templates.fill",
          title: t("templates.fill"),
          run: withSettings("fill in the fields", (editor, settings) => {
            const { changes, cursor } = fillFields(
              editor.state.doc.toString(),
              path,
              new Date(),
              settings,
            );
            if (changes.length === 0) return;
            editor.dispatch({
              changes,
              selection: cursor === null ? undefined : { anchor: cursor },
              scrollIntoView: cursor !== null,
              userEvent: "input",
            });
          }),
        },
      ];
    }, [offered, t, vault, path, view]),
  );
}
