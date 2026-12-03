import { createIcon } from "./create-icon";

/*
 * The buttons of the window in the top right corner. Each is drawn on 16
 * by 16 in the frame of `Icon`.
 */

/** A line at the middle: minimize. */
export const MinimizeIcon = createIcon("MinimizeIcon", <path d="M2.5 8h11" />);

/** A square: maximize. */
export const MaximizeIcon = createIcon(
  "MaximizeIcon",
  <rect x="2.5" y="2.5" width="11" height="11" rx="1" />,
);

/** Two squares, one behind the other: back to the size before. */
export const UnmaximizeIcon = createIcon(
  "UnmaximizeIcon",
  <>
    <rect x="2.5" y="4.5" width="9" height="9" rx="1" />
    <path d="M4.5 4.5v-1a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-1" />
  </>,
);

/** A wide cross: close the window. */
export const CloseWindowIcon = createIcon(
  "CloseWindowIcon",
  <path d="M3 3l10 10M13 3L3 13" />,
);
