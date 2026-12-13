import { createIcon } from "./create-icon";

/*
 * Tables, images in the text and the arrows that move their parts.
 * Each is drawn on 16 by 16 in the frame of `Icon`.
 */

/** A table, its rows marked. */
export const TableRowIcon = createIcon(
  "TableRowIcon",
  <>
    <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
    <path d="M2 6.25h12M2 9.75h12" />
  </>,
);

/** A table, its columns marked. */
export const TableColumnIcon = createIcon(
  "TableColumnIcon",
  <>
    <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
    <path d="M6 2.5v11M10 2.5v11" />
  </>,
);

/** A row, and a plus above or below it. */
export const RowAboveIcon = createIcon(
  "RowAboveIcon",
  <>
    <rect x="2" y="8.5" width="12" height="5" rx="1" />
    <path d="M8 2v4.5M5.75 4.25h4.5" />
  </>,
);

export const RowBelowIcon = createIcon(
  "RowBelowIcon",
  <>
    <rect x="2" y="2.5" width="12" height="5" rx="1" />
    <path d="M8 9.5V14M5.75 11.75h4.5" />
  </>,
);

/** A column, and a plus to the left or the right of it. */
export const ColumnLeftIcon = createIcon(
  "ColumnLeftIcon",
  <>
    <rect x="8.5" y="2" width="5" height="12" rx="1" />
    <path d="M2 8h4.5M4.25 5.75v4.5" />
  </>,
);

export const ColumnRightIcon = createIcon(
  "ColumnRightIcon",
  <>
    <rect x="2.5" y="2" width="5" height="12" rx="1" />
    <path d="M9.5 8H14M11.75 5.75v4.5" />
  </>,
);

/** A table between two bars: stretched to them. */
export const TableWideIcon = createIcon(
  "TableWideIcon",
  <>
    <path d="M1.5 3v10M14.5 3v10" />
    <rect x="4" y="4" width="8" height="8" rx="1" />
    <path d="M4 8h8M8 4v8" />
  </>,
);

/** A line of text running on to a bar: kept to one line. */
export const ColumnNowrapIcon = createIcon(
  "ColumnNowrapIcon",
  <path d="M2 8h9.5M9 5.5 11.5 8 9 10.5M14 3v10" />,
);

/** Two tables between two bars: all of them stretched. */
export const TablesWideIcon = createIcon(
  "TablesWideIcon",
  <>
    <path d="M1.5 2.5v11M14.5 2.5v11" />
    <rect x="4" y="3" width="8" height="4" rx="1" />
    <rect x="4" y="9" width="8" height="4" rx="1" />
  </>,
);

/** A picture at the left, lines of text going round it. */
export const ImageWrapIcon = createIcon(
  "ImageWrapIcon",
  <>
    <rect x="2" y="2.5" width="6" height="6" rx="1" />
    <path d="M10.5 3.5H14M10.5 7H14M2 11h12M2 14h8" />
  </>,
);

export const MoveUpIcon = createIcon(
  "MoveUpIcon",
  <path d="M8 13.5v-11M4 6.5l4-4 4 4" />,
);

export const MoveDownIcon = createIcon(
  "MoveDownIcon",
  <path d="M8 2.5v11M4 9.5l4 4 4-4" />,
);

export const MoveLeftIcon = createIcon(
  "MoveLeftIcon",
  <path d="M13.5 8h-11M6.5 4l-4 4 4 4" />,
);

export const MoveRightIcon = createIcon(
  "MoveRightIcon",
  <path d="M2.5 8h11M9.5 4l4 4-4 4" />,
);
