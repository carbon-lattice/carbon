import type { NotePath, Vault } from "@carbon-lattice/core";
import { useCallback, useState } from "react";
import { errorText } from "../../i18n/error-text";
import { deleteToPreference } from "../../trash/delete-to";
import { useWorkspace } from "../../workspace/workspace";

export interface DeleteNote {
  /** Moves the note to the trash, as the file tree does, and closes it. */
  run(): void;
  /** Why the last try failed, for the user; `null` if it did not. */
  error: string | null;
  dismissError(): void;
}

/**
 * Deleting the open note from its menu: to the trash of the vault or of
 * the system, as the settings say, as "Move to trash" of the file tree.
 * Its unsaved edits are written first, so they are in the trash with it
 * and no save brings the file back; then it leaves every tab.
 */
export function useDeleteNote(vault: Vault, path: NotePath): DeleteNote {
  const { flush, removed } = useWorkspace();
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(() => {
    setError(null);
    void (async () => {
      try {
        await flush();
        await vault.notes.remove(path, {
          permanent: false,
          system: deleteToPreference.get() === "system",
        });
        removed(path);
      } catch (reason) {
        setError(errorText(reason));
      }
    })();
  }, [vault, path, flush, removed]);
  const dismissError = useCallback(() => setError(null), []);
  return { run, error, dismissError };
}
