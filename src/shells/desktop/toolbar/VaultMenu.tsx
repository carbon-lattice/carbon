import { useState } from "react";
import { AppDialog } from "../../../ui/dialog/AppDialog";
import { useT } from "../../../features/i18n/i18n";
import { useAppSettings } from "../../../features/settings/app-settings";
import { DialogHeader } from "../../../ui/dialog/DialogHeader";
import { Tooltip } from "../../../ui/Tooltip";
import { useVaultSession } from "../../../features/vault/vault-session";
import { ToolbarIconButton } from "../../../ui/ToolbarIconButton";
import {
  CloseVaultIcon,
  FolderIcon,
  SandboxIcon,
  VaultIcon,
} from "../../../ui/icons";
import { nameOf } from "../../../features/vault/paths";

/** How many of the recent vaults the dialog offers, the open one aside. */
const RECENT_SHOWN = 5;

/** The icon of a row of the dialog. */
const rowIcon = "size-4.5 shrink-0 text-muted";

const row =
  "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left outline-none hover:bg-raise focus-visible:ring-1 focus-visible:ring-line-strong disabled:text-faint disabled:hover:bg-transparent";

/**
 * The button of the vault at the foot of the toolbar, and its dialog over
 * the blurred window, as the settings: the name and the folder of the
 * open vault, the vaults opened lately to switch to, opening another one
 * in its place or the sandbox, and closing it for the start screen.
 */
export function VaultMenu() {
  const t = useT();
  const { vault, sandbox, opening, open, pickAndOpen, openSandbox, close } =
    useVaultSession();
  const { recentVaults, removeRecentVault } = useAppSettings();
  const [shown, setShown] = useState(false);
  if (vault === null) return null;
  const recent = recentVaults
    .filter(({ path }) => path !== vault.root)
    .slice(0, RECENT_SHOWN);

  // The dialog closes first: the vault opened in its place, or the folder
  // picker, takes the window.
  const then = (action: () => void) => () => {
    setShown(false);
    action();
  };

  return (
    <>
      <Tooltip label={t("shell.vault")} side="right">
        <ToolbarIconButton
          label={t("shell.vault")}
          pressed={shown}
          icon={VaultIcon}
          aria-haspopup="dialog"
          onClick={() => setShown(true)}
        />
      </Tooltip>
      <AppDialog
        open={shown}
        onClose={() => setShown(false)}
        // Centered by its margins, as the settings: a move of half an odd
        // size lands between pixels and blurs the text.
        className="dialog-center flex h-fit max-h-[min(560px,var(--cb-dialog-max-h))] w-[480px] max-w-(--cb-dialog-max-w) flex-col overflow-hidden rounded-lg border border-line bg-bg shadow-dialog"
      >
        <DialogHeader title={t("shell.vault")} />
        <div className="flex min-h-0 flex-col overflow-auto">
          {/* The open vault. */}
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <VaultIcon className="size-5 shrink-0 text-muted" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate font-semibold">
                {nameOf(vault.root)}
              </span>
              <span className="truncate text-small text-faint">
                {vault.root}
              </span>
            </div>
          </div>
          {recent.length > 0 && (
            <section
              aria-labelledby="vault-dialog-recent"
              className="flex flex-col gap-1 border-b border-line p-2"
            >
              <h2
                id="vault-dialog-recent"
                className="px-2 pt-1 text-label font-semibold tracking-[0.06em] text-faint uppercase"
              >
                {t("start.recentVaults")}
              </h2>
              <ul className="flex flex-col">
                {recent.map(({ path }) => (
                  <li
                    key={path}
                    className="flex items-center gap-1 rounded-md hover:bg-raise"
                  >
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 flex-col items-start rounded-md px-2 py-1.5 text-left outline-none focus-visible:ring-1 focus-visible:ring-line-strong disabled:text-faint"
                      disabled={opening}
                      onClick={then(() => void open(path))}
                    >
                      <span className="max-w-full truncate font-medium">
                        {nameOf(path)}
                      </span>
                      <span className="max-w-full truncate text-small text-faint">
                        {path}
                      </span>
                    </button>
                    {/* Takes it off the list only: its folder is not touched. */}
                    <button
                      type="button"
                      className="mr-1 shrink-0 rounded-sm px-1.5 py-0.5 text-small text-muted outline-none hover:bg-selected hover:text-fg focus-visible:ring-1 focus-visible:ring-line-strong"
                      aria-label={t("vault.forgetRecentLabel", {
                        name: nameOf(path),
                      })}
                      onClick={() => void removeRecentVault(path)}
                    >
                      {t("vault.forgetRecent")}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="flex flex-col p-2">
            <button
              type="button"
              className={row}
              disabled={opening}
              onClick={then(() => void pickAndOpen())}
            >
              <FolderIcon className={rowIcon} />
              {t("shell.openAnotherVault")}
            </button>
            {/* In blue, as the card of the start screen. Not in the sandbox:
                its flask in the top row makes it afresh. */}
            {!sandbox && (
              <button
                type="button"
                className={`${row} text-(--cb-callout-blue) hover:bg-[color-mix(in_srgb,var(--cb-callout-blue)_12%,transparent)] focus-visible:ring-(--cb-callout-blue)`}
                disabled={opening}
                onClick={then(() => void openSandbox())}
              >
                <SandboxIcon className="size-4.5 shrink-0" />
                {t("shell.openSandbox")}
              </button>
            )}
            <button type="button" className={row} onClick={then(close)}>
              <CloseVaultIcon className={rowIcon} />
              {t("shell.closeVault")}
            </button>
          </div>
        </div>
      </AppDialog>
    </>
  );
}
