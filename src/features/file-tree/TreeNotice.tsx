import { nameOf } from "../../lib/paths";
import { type FileTree as Tree } from "./use-file-tree";
import { useT } from "../i18n/i18n";
import { ErrorBanner } from "../../ui/ErrorBanner";

/** What went wrong, with a way out. */
export function TreeNotice({ tree }: { tree: Tree }) {
  const t = useT();
  if (tree.trashFailure !== null) {
    const name = nameOf(tree.trashFailure.path);
    return (
      <div
        role="alert"
        className="flex shrink-0 flex-col gap-1.5 border-b border-line px-3 py-2 text-small"
      >
        <p>
          {t("tree.trashFailed", {
            name,
            reason: tree.trashFailure.message,
          })}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="h-6 rounded-sm bg-danger px-2 text-on-danger"
            onClick={tree.removeForGood}
          >
            {t("tree.deleteForGood")}
          </button>
          <button
            type="button"
            className="h-6 rounded-sm border border-line-strong px-2"
            onClick={tree.dismiss}
          >
            {t("tree.keep")}
          </button>
        </div>
      </div>
    );
  }
  if (tree.error !== null) {
    return <ErrorBanner message={tree.error} onDismiss={tree.dismiss} />;
  }
  return null;
}
