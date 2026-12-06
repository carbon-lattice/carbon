import { createIcon } from "./create-icon";

/*
 * The buttons of the formatting bar. Each is drawn on 16 by 16 in the
 * frame of `Icon`.
 */

export const BoldIcon = createIcon(
  "BoldIcon",
  <path
    strokeWidth="1.6"
    d="M4.75 2.75h4a2.6 2.6 0 0 1 0 5.25h-4zM4.75 8h4.75a2.63 2.63 0 0 1 0 5.25H4.75z"
  />,
);

export const ItalicIcon = createIcon(
  "ItalicIcon",
  <path d="M10.5 2.75H6.75M9.25 13.25H5.5M9.25 2.75 6.75 13.25" />,
);

export const StrikethroughIcon = createIcon(
  "StrikethroughIcon",
  <path d="M2.75 8h10.5M11 4.75c-.4-1.2-1.55-2-3-2-1.75 0-3 .95-3 2.3 0 .8.4 1.4 1.2 1.85M5 11.1c.35 1.3 1.55 2.15 3.1 2.15 1.9 0 3.15-1 3.15-2.45 0-.5-.15-.95-.45-1.3" />,
);

/** A marker over a line: highlighted text. */
export const HighlightIcon = createIcon(
  "HighlightIcon",
  <path d="M9.75 2.75l3.5 3.5L8 11.5 4.5 8zM4.5 8l-1 3.5 1 1 3.5-1M2.5 14h11" />,
);

export const InlineCodeIcon = createIcon(
  "InlineCodeIcon",
  <path d="M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5" />,
);

/** An x with a small 2 below at its right. */
export const SubscriptIcon = createIcon(
  "SubscriptIcon",
  <path d="M2.5 4l5.5 6.5M8 4 2.5 10.5M11 11.25c.15-.5.6-.85 1.2-.85.65 0 1.1.4 1.1.95 0 .9-2.3 1.35-2.3 2.4h2.4" />,
);

/** An x with a small 2 above at its right. */
export const SuperscriptIcon = createIcon(
  "SuperscriptIcon",
  <path d="M2.5 5.5 8 12M8 5.5 2.5 12M11 3.25c.15-.5.6-.85 1.2-.85.65 0 1.1.4 1.1.95 0 .9-2.3 1.35-2.3 2.4h2.4" />,
);

export const InsertLinkIcon = createIcon(
  "InsertLinkIcon",
  <path d="M6.9 9.1a2.6 2.6 0 0 0 3.7 0l2.1-2.1A2.6 2.6 0 0 0 9 3.3l-.8.8M9.1 6.9a2.6 2.6 0 0 0-3.7 0L3.3 9A2.6 2.6 0 0 0 7 12.7l.8-.8" />,
);

/** Lines of text with a small 1 above at the end of the first. */
export const FootnoteIcon = createIcon(
  "FootnoteIcon",
  <path d="M2.5 5.5h7M2.5 9h11M2.5 12.5h11M12 2.5v4M11 3.25l1-.75" />,
);

export const HeadingIcon = createIcon(
  "HeadingIcon",
  <path d="M3.5 3v10M11.5 3v10M3.5 8h8" />,
);

export const BulletListIcon = createIcon(
  "BulletListIcon",
  <>
    <path d="M6.5 4h7M6.5 8h7M6.5 12h7" />
    <circle cx="3" cy="4" r=".5" fill="currentColor" />
    <circle cx="3" cy="8" r=".5" fill="currentColor" />
    <circle cx="3" cy="12" r=".5" fill="currentColor" />
  </>,
);

export const OrderedListIcon = createIcon(
  "OrderedListIcon",
  <path d="M6.5 4h7M6.5 8h7M6.5 12h7M2.25 3.25l1-.5V6M2.25 9.4c.15-.4.5-.65.95-.65.55 0 .95.35.95.85 0 .85-1.9 1.3-1.9 2.4h1.9" />,
);

export const TaskListIcon = createIcon(
  "TaskListIcon",
  <path d="M2.25 2.75h3.5v3.5h-3.5zM2.25 9.75h3.5v3.5h-3.5zM3.1 4.55l.65.65 1.2-1.3M8 4.5h5.5M8 11.5h5.5" />,
);

/** Two boxes ticked: every task of a list done. */
export const TasksDoneIcon = createIcon(
  "TasksDoneIcon",
  <path d="M2.25 2.75h3.5v3.5h-3.5zM2.25 9.75h3.5v3.5h-3.5zM3.1 4.55l.65.65 1.2-1.3M3.1 11.55l.65.65 1.2-1.3M8 4.5h5.5M8 11.5h5.5" />,
);

/** Two empty boxes: every task of a list not done. */
export const TasksOpenIcon = createIcon(
  "TasksOpenIcon",
  <path d="M2.25 2.75h3.5v3.5h-3.5zM2.25 9.75h3.5v3.5h-3.5zM8 4.5h5.5M8 11.5h5.5" />,
);

export const QuoteIcon = createIcon(
  "QuoteIcon",
  <path d="M3 3.25v9.5M6.5 5h7M6.5 8h7M6.5 11h4.5" />,
);

export const CodeBlockIcon = createIcon(
  "CodeBlockIcon",
  <path d="M2.75 2.75h10.5v10.5H2.75zM6.75 6.25 5 8l1.75 1.75M9.25 6.25 11 8l-1.75 1.75" />,
);

/** A T with a stroke through it. */
export const ClearFormattingIcon = createIcon(
  "ClearFormattingIcon",
  <path d="M3 4.25V2.75h9.5v1.5M7.75 2.75 6.5 8.25M5 13.25h3.5M6 13.25l.6-2.6M10 10l4 4M14 10l-4 4" />,
);
