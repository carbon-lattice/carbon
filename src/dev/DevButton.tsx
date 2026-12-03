import { Dialog } from "@base-ui/react/dialog";
import type { IndexStatus, Vault } from "@carbon-lattice/core";
import type { ReactNode } from "react";
import { AppDialog } from "../ui/dialog/AppDialog";
import { useDialog } from "../ui/dialog/open-dialog";
import { LANGUAGE_SETTINGS, languagePreference } from "../features/i18n/i18n";
import { THEMES, themePreference } from "../features/theme/use-theme";
import {
  CopyStartupButton,
  StartupTable,
} from "../features/startup/StartupReport";
import { startupRows } from "../features/startup/startup-report";
import { showStartup } from "../features/startup/show-startup";
import { notify } from "../features/notifications/notifications";
import {
  setCheckState,
  showUpdate,
  type AvailableUpdate,
} from "../features/updates/update-state";
import { useIndexStatus } from "../features/vault/use-index-status";
import { Tooltip } from "../ui/Tooltip";
import { DialogCloseButton } from "../ui/dialog/DialogHeader";
import { BugIcon } from "../ui/icons";

/**
 * The dev tools at hand, mounted by the shell in dev builds only: an orange
 * bug in the top row, before the buttons of the panels, that opens a
 * dialog with how the app started, the theme, the language and tests of
 * notices and updates. It is there on the start screen too, where the
 * palette is not. Not translated.
 */
function DevButton({ vault }: { vault: Vault | null }) {
  const [open, setOpen] = useDialog("dev");
  const theme = themePreference.use();
  const language = languagePreference.use();

  return (
    <>
      <Tooltip label="Dev tools">
        <button
          type="button"
          aria-label="Dev tools"
          aria-pressed={open}
          // As tall as the top row, as the panel buttons beside it; only a
          // rounded square around the icon lights up.
          className="group flex h-full w-10 shrink-0 items-center justify-center text-dev outline-none"
          onClick={() => setOpen(!open)}
        >
          <span className="flex size-8 items-center justify-center rounded-md transition-colors duration-100 group-hover:bg-dev/15 group-focus-visible:ring-1 group-focus-visible:ring-dev/60 group-aria-pressed:bg-dev/15">
            <BugIcon className="size-5" />
          </span>
        </button>
      </Tooltip>
      <AppDialog
        open={open}
        keepMounted
        onClose={() => setOpen(false)}
        aria-label="Dev tools"
        className="dialog-center flex h-fit max-h-(--cb-dialog-max-h) w-90 max-w-(--cb-dialog-max-w) flex-col gap-4 overflow-auto rounded-lg border border-line bg-bg p-4 text-small shadow-dialog select-none"
      >
        <div className="flex items-center justify-between">
          <Dialog.Title className="text-ui font-semibold text-dev">
            Dev tools
          </Dialog.Title>
          <DialogCloseButton small />
        </div>

        {vault === null ? (
          <Startup status={null} />
        ) : (
          <VaultStartup vault={vault} />
        )}

        <Section title="Theme">
          <Segmented
            value={theme}
            items={THEMES}
            onChange={themePreference.set}
          />
        </Section>

        <Section title="Language">
          <Segmented
            value={language}
            items={LANGUAGE_SETTINGS}
            onChange={languagePreference.set}
          />
        </Section>

        <div className="flex flex-col gap-1.5">
          <Tooltip
            label="Sends the notice of a slow start, as if the vault took 4.2 s"
            side="left"
          >
            <button
              type="button"
              className={action}
              onClick={() => {
                setOpen(false);
                notify({
                  id: "startup.slow",
                  title: "startup.slowTitle",
                  text: "startup.slowText",
                  params: { seconds: 4.2 },
                  action: { label: "startup.details", run: showStartup },
                });
              }}
            >
              Test notification
            </button>
          </Tooltip>
          <Tooltip
            label="Offers a made-up update, as at start: it downloads in 3 s and installs"
            side="left"
          >
            <button
              type="button"
              className={action}
              onClick={() => {
                setOpen(false);
                offerTestUpdate(false);
              }}
            >
              Test update
            </button>
          </Tooltip>
          <Tooltip
            label="Offers a made-up update whose download fails halfway"
            side="left"
          >
            <button
              type="button"
              className={action}
              onClick={() => {
                setOpen(false);
                offerTestUpdate(true);
              }}
            >
              Test update that fails
            </button>
          </Tooltip>
          <Tooltip
            label="Loads the app page afresh, as F5 in a browser"
            side="left"
          >
            <button
              type="button"
              className={action}
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
          </Tooltip>
        </div>
      </AppDialog>
    </>
  );
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Shows the update dialog with a made-up version, as when one is found at
 * start: nothing is downloaded or installed, and in a dev build the app is
 * not started again (`Updates`). The download takes about 3 s, or fails
 * halfway when `fails`.
 */
function offerTestUpdate(fails: boolean) {
  const update: AvailableUpdate = {
    version: "9.9.9",
    notes:
      "A test update from the dev tools.\n\n- Nothing is downloaded\n- Nothing is installed",
    installable: true,
    async install(onProgress) {
      onProgress(null);
      await wait(500);
      for (let step = 1; step <= 10; step++) {
        await wait(250);
        if (fails && step === 6) {
          throw new Error("The test update failed halfway, as asked");
        }
        onProgress(step / 10);
      }
    },
  };
  setCheckState({ kind: "available", update });
  showUpdate();
}

/** How the open vault started (the log has it too: `StartupHost`). */
function VaultStartup({ vault }: { vault: Vault }) {
  return <Startup status={useIndexStatus(vault)} />;
}

/**
 * How the app started, as in the settings (`StartupHost`): a table of
 * times from the start of the app, with a button that copies it as text.
 */
function Startup({ status }: { status: IndexStatus | null }) {
  const rows = startupRows(status);
  return (
    <Section
      title="Startup"
      action={
        <CopyStartupButton
          rows={rows}
          className="flex h-6 items-center gap-1.5 rounded-md px-2 text-muted outline-none hover:bg-raise hover:text-fg focus-visible:ring-1 focus-visible:ring-line-strong"
        />
      }
    >
      <StartupTable rows={rows} />
    </Section>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  /** A control at the right of the title. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex h-6 items-center justify-between">
        <h2 className="text-label font-semibold tracking-[0.06em] text-faint uppercase">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** One of a few values, as buttons side by side. */
function Segmented<T extends string>({
  value,
  items,
  onChange,
}: {
  value: T;
  items: readonly T[];
  onChange(value: T): void;
}) {
  return (
    <div className="flex rounded-md border border-line-strong p-0.5">
      {items.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={item === value}
          className="h-6 flex-1 rounded-sm outline-none hover:bg-raise focus-visible:ring-1 focus-visible:ring-line-strong aria-pressed:bg-selected aria-pressed:font-medium"
          onClick={() => onChange(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

const action =
  "h-7 rounded-md border border-line-strong bg-panel px-2.5 text-left outline-none hover:bg-raise focus-visible:ring-1 focus-visible:ring-line-strong disabled:text-faint";

export default DevButton;
