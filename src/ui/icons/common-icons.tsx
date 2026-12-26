import { createIcon } from "./create-icon";

/*
 * The small marks shared across the app: closing, ticking, chevrons and
 * arrows. Each is drawn on 16 by 16 in the frame of `Icon`, unless it
 * says otherwise.
 */

/** A cross: closes a dialog, a tab, a notice; clears a field. */
export const CloseIcon = createIcon(
  "CloseIcon",
  <path d="M4 4l8 8M12 4l-8 8" />,
  { strokeWidth: 1.5 },
);

/** A plus: zooms in. */
export const PlusIcon = createIcon("PlusIcon", <path d="M8 3.5v9M3.5 8h9" />);

/** A minus: zooms out. */
export const MinusIcon = createIcon("MinusIcon", <path d="M3.5 8h9" />);

/** A tick: the chosen item of a menu, saved, copied. */
export const CheckIcon = createIcon(
  "CheckIcon",
  <path d="M3.5 8.5l3 3 6-7" />,
  { strokeWidth: 1.5 },
);

/** The tick of the chosen item of a select list, a little larger. */
export const SelectCheckIcon = createIcon(
  "SelectCheckIcon",
  <path d="M2.5 6.3l2.4 2.4 4.6-5" />,
  {
    viewBox: "0 0 12 12",
    width: 14,
    height: 14,
    className: "",
    strokeWidth: 1.5,
  },
);

/** A chevron to the right: a folder or a group to open, a submenu. */
export const ChevronRightIcon = createIcon(
  "ChevronRightIcon",
  <path d="M6 4l4 4-4 4" />,
);

/** A chevron to the left: back. */
export const ChevronLeftIcon = createIcon(
  "ChevronLeftIcon",
  <path d="M10 4l-4 4 4 4" />,
);

/** Two chevrons, up and down: a list that opens from its button. */
export const ChevronUpDownIcon = createIcon(
  "ChevronUpDownIcon",
  <path d="M2.5 4l2.5-2.5 2.5 2.5M2.5 6l2.5 2.5 2.5-2.5" />,
  { viewBox: "0 0 10 10", width: 12, height: 12, className: "" },
);

/** Two chevrons going apart: unfold everything. */
export const ChevronsApartIcon = createIcon(
  "ChevronsApartIcon",
  <path d="M5 6l3-3 3 3M5 10l3 3 3-3" />,
);

/** Two chevrons coming together: fold everything. */
export const ChevronsTogetherIcon = createIcon(
  "ChevronsTogetherIcon",
  <path d="M5 3l3 3 3-3M5 13l3-3 3 3" />,
);

/** An arrow going back round to the left: restore, reset to the start. */
export const RestoreIcon = createIcon(
  "RestoreIcon",
  <path d="M3 6.5h6.5a3.5 3.5 0 0 1 0 7H6M5.5 4 3 6.5 5.5 9" />,
);

/** A circle of an arrow going back: back to the default. */
export const ResetIcon = createIcon(
  "ResetIcon",
  <path d="M3 8a5 5 0 1 0 1.5-3.6M3 2.5V5h2.5" />,
  { strokeWidth: 1.5 },
);

/** An arrow out of a door: leave. */
export const ExitIcon = createIcon(
  "ExitIcon",
  <path d="M9.5 2.5h-5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h5M7 8h6.5M11 5.5 13.5 8 11 10.5" />,
);

/**
 * A bell: the notifications. Lucide's "bell" (ISC license), on its own 24
 * by 24 grid: its line as thick as those of the 16 by 16 icons.
 */
export const BellIcon = createIcon(
  "BellIcon",
  <>
    <path d="M10.268 21a2 2 0 0 0 3.464 0" />
    <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
  </>,
  { viewBox: "0 0 24 24", strokeWidth: 1.875 },
);

/**
 * A calendar with its days. Lucide's "calendar-days" (ISC license), on its
 * own 24 by 24 grid: its line as thick as those of the 16 by 16 icons.
 */
export const CalendarIcon = createIcon(
  "CalendarIcon",
  <>
    <path d="M8 2v3M16 2v3" />
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M3 9h18" />
    <path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01" />
  </>,
  { viewBox: "0 0 24 24", strokeWidth: 1.875 },
);

/**
 * A flask, for trying things out: its lip, its neck, its body widening
 * down and the line of what is inside. The sign of the sandbox.
 */
export const SandboxIcon = createIcon(
  "SandboxIcon",
  <path d="M5.5 1.5h5M6.5 1.5v4.25L2.9 12.4a1.1 1.1 0 0 0 .97 1.6h8.26a1.1 1.1 0 0 0 .97-1.6L9.5 5.75V1.5M4.4 9.75h7.2" />,
);

/** Three sliders with their knobs, square ends: what is shown is filtered. */
export const FilterIcon = createIcon(
  "FilterIcon",
  <>
    <path d="M3.75 5.75h12.5M3.75 10.25h12.5M3.75 14.75h12.5" />
    <path d="M7.25 3.75v4M12.75 8.25v4M9.25 12.75v4" />
  </>,
  {
    viewBox: "0 0 20 20",
    strokeWidth: 1.5,
    strokeLinecap: "square",
    strokeLinejoin: "miter",
  },
);

/** A bug: the head, the body with its seam, three legs a side. */
export const BugIcon = createIcon(
  "BugIcon",
  <>
    <path d="M6 5.5V5a2 2 0 0 1 4 0v.5" />
    <rect x="4.5" y="5.5" width="7" height="8.25" rx="3.5" />
    <path d="M8 8.25v3.5M4.5 9.75H2.25M13.75 9.75H11.5M4.75 7.5 2.75 6M11.25 7.5l2-1.5M4.75 12.25l-2 1.5M11.25 12.25l2 1.5" />
  </>,
);

/** A stopwatch: the dial, its hand, the button on top. How long it took. */
export const StopwatchIcon = createIcon(
  "StopwatchIcon",
  <>
    <circle cx="8" cy="9" r="5" />
    <path d="M8 9V6.5M6.5 2.5h3M8 2.5V4M12 4.5l1-1" />
  </>,
);

/** Three dots one above another: more. */
export const MoreIcon = createIcon(
  "MoreIcon",
  <>
    <circle cx="8" cy="3.5" r="1.1" />
    <circle cx="8" cy="8" r="1.1" />
    <circle cx="8" cy="12.5" r="1.1" />
  </>,
  { fill: "currentColor", stroke: "none" },
);
