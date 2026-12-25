import type { NotePath } from "@carbon-lattice/core";
import type { EditorView } from "@codemirror/view";
import { useCallback, useMemo, useRef, useState } from "react";
import { titleOf } from "../../../lib/paths";
import { useCommands } from "../../commands/commands";
import { errorText } from "../../i18n/error-text";
import { useT } from "../../i18n/i18n";
import { log } from "../../log/log";
import { inlineTitlePreference } from "../../settings/note-style";
import type { ImageHost } from "../images/image-host";
import type { LinkHost } from "../links/link-completion";
import { frontmatterEnd, textStart } from "../live-preview/frontmatter-range";
import { printNote } from "./paper";
import { startsWithName } from "./starts-with-name";

export interface ExportPdf {
  run(): void;
  /** Why the last try failed, for the user; `null` if it did not. */
  error: string | null;
  dismissError(): void;
}

/**
 * "Export to PDF" in the menu of the note and in the command palette: the
 * note as it is in the editor, unsaved edits too, without its properties,
 * goes to the print dialog, where a PDF is one of the printers.
 */
export function useExportPdf(
  path: NotePath,
  view: () => EditorView | null,
  active: boolean,
  images: ImageHost,
  links: LinkHost,
): ExportPdf {
  const t = useT();
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const run = useCallback(() => {
    const state = view()?.state;
    if (state === undefined || running.current) return;
    running.current = true;
    setError(null);
    const end = frontmatterEnd(state);
    const text = state.sliceDoc(end === null ? 0 : textStart(state, end));
    const name = titleOf(path);
    printNote({
      name,
      showName: inlineTitlePreference.get() && !startsWithName(text, name),
      text,
      images,
      links,
    })
      .catch((reason: unknown) => {
        log.error("The note could not be exported", reason);
        setError(errorText(reason));
      })
      .finally(() => (running.current = false));
  }, [path, view, images, links]);
  useCommands(
    useMemo(
      () =>
        active
          ? [{ id: "editor.exportPdf", title: t("editor.exportPdf"), run }]
          : [],
      [active, t, run],
    ),
  );
  const dismissError = useCallback(() => setError(null), []);
  return { run, error, dismissError };
}
