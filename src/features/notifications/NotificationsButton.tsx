import { Dialog } from "@base-ui/react/dialog";
import { useMemo } from "react";
import { AppDialog } from "../../ui/dialog/AppDialog";
import { openDialog, useDialog } from "../../ui/dialog/open-dialog";
import { useCommands } from "../commands/commands";
import { useT } from "../i18n/i18n";
import { Tooltip } from "../../ui/Tooltip";
import {
  dismiss,
  dismissAll,
  markRead,
  useNotifications,
  type AppNotification,
} from "./notifications";
import { BellIcon, CloseIcon } from "../../ui/icons";
import { secondaryButton, textButton } from "../../ui/button-styles";
import { DialogHeader } from "../../ui/dialog/DialogHeader";
import { TopRowButton } from "../../ui/TopRowButton";

/** Opens the notifications; the dot on the bell goes. */
function openNotifications(): void {
  markRead();
  openDialog("notifications");
}

/**
 * A bell in the top row of the window, beside the graph and the calendar,
 * that opens the notifications (`NotificationsDialog`). A dot on the bell
 * tells of one not yet seen; opening the dialog takes it away. Shown with
 * nothing in it too, so the buttons beside it keep their places.
 */
export function NotificationsButton() {
  const t = useT();
  const { unread } = useNotifications();
  const [open] = useDialog("notifications");
  const label = unread ? t("notifications.unread") : t("notifications.title");

  return (
    <Tooltip label={label}>
      <TopRowButton
        label={label}
        icon={BellIcon}
        pressed={open}
        aria-haspopup="dialog"
        onClick={openNotifications}
      >
        {unread && (
          <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-link ring-2 ring-panel" />
        )}
      </TopRowButton>
    </Tooltip>
  );
}

/**
 * The notifications in a dialog over the blurred window, as the settings:
 * news that need not interrupt, such as a slow start. Opened by the bell,
 * or from the palette while the bell is hidden too. Mount it once, inside
 * the commands provider, while a vault is open.
 */
export function NotificationsDialog() {
  const t = useT();
  const { list } = useNotifications();
  const [open, setOpen] = useDialog("notifications");

  useCommands(
    useMemo(
      () => [
        {
          id: "notifications.show",
          title: t("notifications.show"),
          run: openNotifications,
        },
      ],
      [t],
    ),
  );

  return (
    <AppDialog
      open={open}
      onClose={() => setOpen(false)}
      // Centered by its margins, as the settings: a move of half an odd
      // size lands between pixels and blurs the text. As tall as what it
      // holds, up to a limit.
      className="dialog-center flex h-fit max-h-[min(560px,var(--cb-dialog-max-h))] w-[480px] max-w-(--cb-dialog-max-w) flex-col overflow-hidden rounded-lg border border-line bg-bg shadow-dialog"
    >
      <DialogHeader title={t("notifications.title")}>
        {list.length > 0 && (
          <button type="button" className={textButton} onClick={dismissAll}>
            {t("notifications.clear")}
          </button>
        )}
      </DialogHeader>
      {list.length === 0 ? (
        <p className="px-4 py-8 text-center text-muted">
          {t("notifications.empty")}
        </p>
      ) : (
        <ul className="flex min-h-0 flex-col divide-y divide-line overflow-auto">
          {list.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
            />
          ))}
        </ul>
      )}
    </AppDialog>
  );
}

function NotificationItem({ notification }: { notification: AppNotification }) {
  const t = useT();
  const { id, title, text, params, action } = notification;
  return (
    <li className="flex items-start gap-2 py-3 pr-2 pl-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-medium">{t(title, params)}</p>
        {text !== undefined && <p className="text-muted">{t(text, params)}</p>}
        {action !== undefined && (
          <Dialog.Close
            className={`${secondaryButton} mt-1 self-start`}
            onClick={action.run}
          >
            {t(action.label)}
          </Dialog.Close>
        )}
      </div>
      <Tooltip label={t("notifications.dismiss")}>
        <button
          type="button"
          aria-label={t("notifications.dismiss")}
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-faint outline-none hover:bg-raise hover:text-fg focus-visible:ring-1 focus-visible:ring-line-strong"
          onClick={() => dismiss(id)}
        >
          <CloseIcon className="size-4" strokeWidth={1.25} />
        </button>
      </Tooltip>
    </li>
  );
}
