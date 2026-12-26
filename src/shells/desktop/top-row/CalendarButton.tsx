import { Popover } from "@base-ui/react/popover";
import type { Vault } from "@carbon-lattice/core";
import { useState } from "react";
import { CalendarPanel } from "../../../features/calendar/CalendarPanel";
import { useT } from "../../../features/i18n/i18n";
import { CalendarIcon } from "../../../ui/icons";
import { Tooltip } from "../../../ui/Tooltip";
import { TopRowButton } from "../../../ui/TopRowButton";

/**
 * The button of the calendar in the top row, beside the graph: it opens
 * a month of daily notes below it (`CalendarPanel`), which shuts once a
 * day is picked.
 */
export function CalendarButton({ vault }: { vault: Vault }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const label = t("topRow.calendar");
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Tooltip label={label} disabled={open}>
        <Popover.Trigger
          render={
            <TopRowButton label={label} icon={CalendarIcon} pressed={open} />
          }
        />
      </Tooltip>
      <Popover.Portal>
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className="z-40 outline-none"
        >
          <Popover.Popup
            aria-label={label}
            className="w-68 origin-(--transform-origin) rounded-lg border border-line bg-bg p-2 text-ui text-fg shadow-dialog outline-none transition-[opacity,scale] duration-100 ease-out select-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
            // The note opened takes the focus, not this button again.
            finalFocus={false}
          >
            <CalendarPanel vault={vault} onPicked={() => setOpen(false)} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
