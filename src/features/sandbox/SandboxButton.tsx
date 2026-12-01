import { Menu } from "@base-ui/react/menu";
import { useT } from "../i18n/i18n";
import { Tooltip } from "../../ui/Tooltip";
import { useVaultSession } from "../vault/vault-session";
import { ExitIcon, RestoreIcon, SandboxIcon } from "../../ui/icons";
import { MenuItem, MenuPanel } from "../../ui/menu";

/**
 * A blue flask in the top row while the sandbox is open, so it is told
 * apart from a vault of your own, as the dev tools are by their bug. Its
 * menu makes the sandbox afresh, the sample notes as they were, or leaves
 * it for the start screen.
 */
export function SandboxButton() {
  const t = useT();
  const { opening, openSandbox, close } = useVaultSession();
  return (
    <Menu.Root>
      <Tooltip label={t("sandbox.label")}>
        <Menu.Trigger
          aria-label={t("sandbox.label")}
          // As tall as the top row, as the buttons beside it; only a
          // rounded square around the icon lights up.
          className="group flex h-full w-10 shrink-0 items-center justify-center text-(--cb-callout-blue) outline-none"
        >
          <span className="flex size-8 items-center justify-center rounded-md transition-colors duration-100 group-hover:bg-[color-mix(in_srgb,var(--cb-callout-blue)_15%,transparent)] group-focus-visible:ring-1 group-focus-visible:ring-(--cb-callout-blue) group-data-popup-open:bg-[color-mix(in_srgb,var(--cb-callout-blue)_15%,transparent)]">
            <SandboxIcon className="size-5" />
          </span>
        </Menu.Trigger>
      </Tooltip>
      <MenuPanel
        positioner={{
          side: "bottom",
          align: "end",
          sideOffset: 4,
          collisionPadding: 8,
        }}
        popup={{ finalFocus: false }}
        className="w-max"
      >
        <MenuItem disabled={opening} onClick={() => void openSandbox()}>
          {/* An arrow turning back: as it was. */}
          <RestoreIcon className="size-4 shrink-0 text-muted" />
          {t("sandbox.reset")}
        </MenuItem>
        <MenuItem onClick={close}>
          <ExitIcon className="size-4 shrink-0 text-muted" />
          {t("sandbox.leave")}
        </MenuItem>
      </MenuPanel>
    </Menu.Root>
  );
}
