import { createIcon } from "./create-icon";

/*
 * Notes, folders, tabs and moving them.
 * Each is drawn on 16 by 16 in the frame of `Icon`.
 */

export const NoteIcon = createIcon(
  "NoteIcon",
  <>
    <path d="M4 1.5h5l3.5 3.5v9a.5.5 0 0 1-.5.5H4a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5z" />
    <path d="M9 1.5V5h3.5M6 8.5h4M6 11h4" />
  </>,
);

export const NewNoteIcon = createIcon(
  "NewNoteIcon",
  <>
    <path d="M8.5 14.5H4a.5.5 0 0 1-.5-.5V2a.5.5 0 0 1 .5-.5h5l3.5 3.5v3" />
    <path d="M9 1.5V5h3.5M12.5 10.5v4M10.5 12.5h4" />
  </>,
);

export const FolderIcon = createIcon(
  "FolderIcon",
  <path d="M1.5 4.5A1.5 1.5 0 0 1 3 3h3l1.5 1.5H13a1.5 1.5 0 0 1 1.5 1.5v5.5A1.5 1.5 0 0 1 13 13H3a1.5 1.5 0 0 1-1.5-1.5z" />,
);

export const NewFolderIcon = createIcon(
  "NewFolderIcon",
  <path d="M7.5 13H3a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 3 3h3l1.5 1.5H13a1.5 1.5 0 0 1 1.5 1.5v2M12.5 9.5v5M10 12h5" />,
);

/** A tab: a page with the corner of a new one beside it. */
export const NewTabIcon = createIcon(
  "NewTabIcon",
  <>
    <rect x="1.5" y="3.5" width="10" height="10" rx="1.5" />
    <path d="M4.5 1.5h9a1 1 0 0 1 1 1v9M6.5 6.5v4M4.5 8.5h4" />
  </>,
);

/** A tab with a cross in it. */
export const CloseTabIcon = createIcon(
  "CloseTabIcon",
  <>
    <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
    <path d="M6 6l4 4M10 6l-4 4" />
  </>,
);

/** An arrow up to a line: to the top of the tree. */
export const MoveToRootIcon = createIcon(
  "MoveToRootIcon",
  <path d="M3 2.5h10M8 14V6M4.75 9.25 8 6l3.25 3.25" />,
);

/** An arrow from one box into another. */
export const MoveAcrossIcon = createIcon(
  "MoveAcrossIcon",
  <path d="M1.5 8h8M7 5.25 9.75 8 7 10.75M6 3V2.5a1 1 0 0 1 1-1h6.5a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V13" />,
);

/** A folder open, with an arrow out of it. */
export const FileManagerIcon = createIcon(
  "FileManagerIcon",
  <path d="M1.5 12V4A1.5 1.5 0 0 1 3 2.5h2.5L7 4h4.5A1.5 1.5 0 0 1 13 5.5V7M1.5 12l2-4.5a1 1 0 0 1 .9-.5h9.6l-2.2 5.4a1 1 0 0 1-.9.6H2.5a1 1 0 0 1-1-1z" />,
);

/** A folder and the way to it. */
export const FolderPathIcon = createIcon(
  "FolderPathIcon",
  <path d="M1.5 5a1 1 0 0 1 1-1h2.75l1.25 1.25H10a1 1 0 0 1 1 1V11a1 1 0 0 1-1 1H2.5a1 1 0 0 1-1-1zM13 6.5l1.5 1.75L13 10" />,
);

/** A page with its name on top. */
export const NoteNameIcon = createIcon(
  "NoteNameIcon",
  <path d="M4 1.5h5.5L13 5v8.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM5.5 7.5h5M5.5 10h3" />,
);

/** A frame cut in two side by side, the right part new. */
export const SplitRightIcon = createIcon(
  "SplitRightIcon",
  <>
    <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
    <path d="M8 2.5v11M11.25 6.5v3M9.75 8h3" />
  </>,
);

/** A frame cut in two one above another, the lower part new. */
export const SplitDownIcon = createIcon(
  "SplitDownIcon",
  <>
    <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
    <path d="M1.5 8h13M8 9.5v2.5M6.75 10.75h2.5" />
  </>,
);

/** A frame cut in two: a tab split into panes. */
export const PanesIcon = createIcon(
  "PanesIcon",
  <>
    <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
    <path d="M8 2.5v11" />
  </>,
  { strokeWidth: 1.5 },
);

/** A page with an arrow down out of it: export. */
export const ExportIcon = createIcon(
  "ExportIcon",
  <path d="M9 1.5H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V5.5zM9 1.5v4h4M8 7.5v4.5M6 10l2 2 2-2" />,
);
