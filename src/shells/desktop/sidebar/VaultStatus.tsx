import type { Vault } from "@carbon-lattice/core";
import { useT } from "../../../features/i18n/i18n";
import { IndexTiming } from "../../../features/vault/IndexTiming";
import { useIndexStatus } from "../../../features/vault/use-index-status";
import { Tooltip } from "../../../ui/Tooltip";
import { errorText } from "../../../features/i18n/error-text";

/**
 * What the user should know about the vault, at the foot of the sidebar:
 * how far indexing is, and what does not work. Nothing while all is well.
 */
export function VaultStatus({ vault }: { vault: Vault }) {
  const t = useT();
  const index = useIndexStatus(vault);
  // A scan with nothing to do is over a moment later: not worth a line.
  const indexing = index.state === "scanning" && index.total !== 0;
  if (vault.watching && index.state !== "failed" && !indexing && !SHOW_TIMING) {
    return null;
  }
  return (
    <div className="flex shrink-0 flex-col gap-1 border-t border-line px-3 py-2 text-small text-faint">
      {!vault.watching && (
        <p className="text-danger">{t("shell.notWatching")}</p>
      )}
      <IndexState vault={vault} />
      {SHOW_TIMING && <IndexTiming status={index} />}
    </div>
  );
}

/**
 * Whether the sidebar shows how long the startup scan took: in a build
 * made with `VITE_CARBON_TIMING=1`, to measure a release build against
 * the budgets (C-602). A dev build shows it in the dev tools instead.
 */
const SHOW_TIMING =
  !import.meta.env.DEV && import.meta.env.VITE_CARBON_TIMING === "1";

/**
 * What the index is doing, while it is not ready: how far the startup scan
 * is, or that links and backlinks do not work without it. Nothing once it
 * is ready.
 */
function IndexState({ vault }: { vault: Vault }) {
  const t = useT();
  const status = useIndexStatus(vault);
  if (status.state === "ready") return null;
  if (status.state === "failed") {
    const reason = errorText(status.error, t);
    return (
      <Tooltip label={reason}>
        <p className="text-danger">{t("shell.indexFailed")}</p>
      </Tooltip>
    );
  }
  const { done, total } = status;
  // Nothing changed since the last start: ready a moment later.
  if (total === 0) return null;
  return (
    <p role="status">
      {total === null
        ? t("shell.indexing")
        : t("shell.indexingOf", { done, count: total })}
    </p>
  );
}
