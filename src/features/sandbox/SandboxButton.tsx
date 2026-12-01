import { Menu } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import { useT } from "../i18n/i18n";
import { Tooltip } from "../../ui/Tooltip";
import { useVaultSession } from "../vault/vault-session";
import { SANDBOX } from "./sandbox-icon";

const item =
  "flex h-7 cursor-default items-center gap-2 rounded-sm px-2 whitespace-nowrap outline-none select-none data-highlighted:bg-raise";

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
            <Icon className="size-5">
              <path d={SANDBOX} />
            </Icon>
          </span>
        </Menu.Trigger>
      </Tooltip>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={4}
          collisionPadding={8}
          className="z-50 outline-none"
        >
          <Menu.Popup
            finalFocus={false}
            className="w-max min-w-56 rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none"
          >
            <Menu.Item
              className={item}
              disabled={opening}
              onClick={() => void openSandbox()}
            >
              {/* An arrow turning back: as it was. */}
              <Icon className="size-4 text-muted">
                <path d="M3 6.5h6.5a3.5 3.5 0 0 1 0 7H6M5.5 4 3 6.5 5.5 9" />
              </Icon>
              {t("sandbox.reset")}
            </Menu.Item>
            <Menu.Item className={item} onClick={close}>
              {/* A door with an arrow out of it. */}
              <Icon className="size-4 text-muted">
                <path d="M9.5 2.5h-5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h5M7 8h6.5M11 5.5 13.5 8 11 10.5" />
              </Icon>
              {t("sandbox.leave")}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function Icon({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}
