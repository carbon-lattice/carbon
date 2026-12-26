import { createIcon } from "./create-icon";

/** A bookmark ribbon. */
const BOOKMARK =
  "M4.5 1.75h7a.75.75 0 0 1 .75.75v11.75L8 11.4l-4.25 2.85V2.5a.75.75 0 0 1 .75-.75z";

/*
 * The views and tools of the app, as on the toolbar.
 * Each is drawn on 16 by 16 in the frame of `Icon`.
 */

/** A house, the start page: Lucide's "house", brought to 16 by 16. */
export const HomeIcon = createIcon(
  "HomeIcon",
  <g transform="scale(0.6667)" strokeWidth="1.875">
    <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
    <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </g>,
);

export const TagsIcon = createIcon(
  "TagsIcon",
  <>
    <path d="M1.5 2.5v4.6a1 1 0 0 0 .3.7l6.4 6.4a1 1 0 0 0 1.4 0l4.1-4.1a1 1 0 0 0 0-1.4L7.3 2.3a1 1 0 0 0-.7-.3H2a.5.5 0 0 0-.5.5z" />
    <circle cx="4.75" cy="5.25" r="1" />
  </>,
);

/** A card of keys and values, as the frontmatter of a note. */
export const PropertiesIcon = createIcon(
  "PropertiesIcon",
  <>
    <rect x="2" y="2.5" width="12" height="11" rx="1.5" />
    <path d="M4.75 6h1.5M8.5 6h2.75M4.75 10h1.5M8.5 10h2.75" />
  </>,
);

export const BookmarkIcon = createIcon("BookmarkIcon", <path d={BOOKMARK} />);

/**
 * A folder with a pencil across its corner: Lucide's "folder-pen",
 * drawn on 24 by 24, brought to 16 by 16 with lines as thin as the rest.
 */
export const DraftsIcon = createIcon(
  "DraftsIcon",
  <g transform="scale(0.6667)" strokeWidth="1.875">
    <path d="M2 11.5V5a2 2 0 0 1 2-2h3.9c.7 0 1.3.3 1.7.9l.8 1.2c.4.6 1 .9 1.7.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9.5" />
    <path d="M11.378 13.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z" />
  </g>,
);

/** A die showing three. */
export const RandomNoteIcon = createIcon(
  "RandomNoteIcon",
  <>
    <rect x="2" y="2" width="12" height="12" rx="2.5" />
    <circle cx="5.25" cy="5.25" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="8" cy="8" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="10.75" cy="10.75" r="0.9" fill="currentColor" stroke="none" />
  </>,
);

/** Blocks of several sizes: the saved layouts of tabs and panels. */
export const LayoutsIcon = createIcon(
  "LayoutsIcon",
  <>
    <rect x="2" y="2" width="5" height="7" rx="1" />
    <rect x="9" y="2" width="5" height="4" rx="1" />
    <rect x="9" y="8" width="5" height="6" rx="1" />
    <rect x="2" y="11" width="5" height="3" rx="1" />
  </>,
);

/** A note with a clock on its corner: one named by when it is made. */
export const UniqueNoteIcon = createIcon(
  "UniqueNoteIcon",
  <>
    <path d="M7 14.5H4a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5h5l3.5 3.5v2" />
    <path d="M9 1.5V5h3.5" />
    <circle cx="11.5" cy="11.5" r="3" />
    <path d="M11.5 10v1.5l1 .75" />
  </>,
);

/**
 * A calendar with its days: the note of today. Lucide's "calendar-days"
 * (ISC license), on its own 24 by 24 grid: its line as thick as those of
 * the 16 by 16 icons.
 */
export const DailyNoteIcon = createIcon(
  "DailyNoteIcon",
  <>
    <path d="M8 2v3M16 2v3" />
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M3 9h18" />
    <path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01" />
  </>,
  { viewBox: "0 0 24 24", strokeWidth: 1.875 },
);

/** Three notes and the links between them. */
export const GraphIcon = createIcon(
  "GraphIcon",
  <>
    <circle cx="4" cy="4.5" r="2" />
    <circle cx="12" cy="6" r="2" />
    <circle cx="6.5" cy="12" r="2" />
    <path d="M5.95 4.95l4.1.6M10.6 7.45l-2.7 3.1M4.8 6.35l.95 3.8" />
  </>,
);

export const CommandsIcon = createIcon(
  "CommandsIcon",
  <>
    <rect x="1.5" y="2.5" width="13" height="11" rx="2" />
    <path d="M4.5 6l2 2-2 2M8.5 10h3" />
  </>,
);

export const SlidersIcon = createIcon(
  "SlidersIcon",
  <>
    <path d="M2 4.5h2M7.5 4.5H14M2 11.5h6.5M12 11.5h2" />
    <circle cx="5.75" cy="4.5" r="1.75" />
    <circle cx="10.25" cy="11.5" r="1.75" />
  </>,
);

/**
 * The headings of a note as a list: a dot before each, the two under
 * the first set in.
 */
export const OutlineIcon = createIcon(
  "OutlineIcon",
  <>
    <path d="M5 4h8.5M8 8h5.5M8 12h5.5" />
    <g fill="currentColor" stroke="none">
      <circle cx="2.75" cy="4" r="1" />
      <circle cx="5.75" cy="8" r="1" />
      <circle cx="5.75" cy="12" r="1" />
    </g>
  </>,
);

/** An arrow coming into a note from outside it: the notes that link here. */
export const BacklinksIcon = createIcon(
  "BacklinksIcon",
  <path d="M7.5 2.5h4.5a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H7.5M2 8h7.5M7 5.5 9.5 8 7 10.5" />,
);

/** A clock with an arrow turning back round it: earlier versions of a note. */
export const VersionsIcon = createIcon(
  "VersionsIcon",
  <path d="M2 8a6 6 0 1 0 6-6 6.5 6.5 0 0 0-4.5 1.83L2 5.33M2 2v3.33h3.33M8 4.67V8l2.67 1.33" />,
);

/** A safe: its door, the dial on it and its feet. */
export const VaultIcon = createIcon(
  "VaultIcon",
  <>
    <rect x="2" y="2" width="12" height="10.5" rx="1.5" />
    <circle cx="8" cy="7.25" r="2.25" />
    <path d="M8 5v.75M4.5 12.5v1.5M11.5 12.5v1.5" />
  </>,
);

export const CloseVaultIcon = createIcon(
  "CloseVaultIcon",
  <path d="M6.5 2.5h-3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3M10.5 5l3 3-3 3M13.5 8H6" />,
);

/** The bookmark ribbon filled: the item is bookmarked. */
export const BookmarkFilledIcon = createIcon(
  "BookmarkFilledIcon",
  <path d={BOOKMARK} />,
  { fill: "currentColor" },
);
