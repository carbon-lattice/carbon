import { Dialog } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { useT } from "../../features/i18n/i18n";
import { toolButton } from "../button-styles";
import { cx } from "../cx";
import { CloseIcon } from "../icons";
import { Tooltip } from "../Tooltip";

/**
 * The button that closes the dialog it is in, with its tooltip and Esc.
 * `small` is the size of a compact dialog without a header bar.
 */
export function DialogCloseButton({
  small = false,
  className,
}: {
  small?: boolean;
  className?: string;
}) {
  const t = useT();
  return (
    <Tooltip label={t("common.close")} shortcut="Esc">
      <Dialog.Close
        aria-label={t("common.close")}
        // Passed over by the focus as the dialog opens (`AppDialog`).
        data-dialog-close
        className={cx(toolButton, small && "size-7", className)}
      >
        <CloseIcon className={small ? "size-4" : "size-5"} />
      </Dialog.Close>
    </Tooltip>
  );
}

/**
 * The bar at the top of a large dialog, as the settings: its title, what
 * `children` add (as a button that clears), and the close button.
 */
export function DialogHeader({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 border-b border-line bg-panel pr-1.5 pl-4">
      <Dialog.Title className="mr-auto font-semibold">{title}</Dialog.Title>
      {children}
      <DialogCloseButton />
    </header>
  );
}
