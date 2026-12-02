import { useT } from "../../features/i18n/i18n";
import { Tooltip } from "../../features/ui/Tooltip";

/**
 * The button of the calendar in the top row, beside the graph: the
 * calendar is planned and not there yet, so the button is greyed out and
 * does nothing; its tooltip says it is coming. Not `disabled`, so the
 * tooltip still shows under the pointer.
 */
export function CalendarButton() {
  const t = useT();
  const label = t("calendar.soon");
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-disabled="true"
        // As the graph beside it, without the light on hover: nothing to press.
        className="flex h-full w-10 shrink-0 cursor-default items-center justify-center text-muted opacity-40 outline-none focus-visible:opacity-60"
      >
        <span className="flex size-8 items-center justify-center rounded-md">
          {/* Lucide's "calendar-days" (ISC license), on its own 24 by 24
              grid: its line as thick as those of the 16 by 16 icons beside. */}
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.875"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M8 2v3M16 2v3" />
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M3 9h18" />
            <path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01" />
          </svg>
        </span>
      </button>
    </Tooltip>
  );
}
