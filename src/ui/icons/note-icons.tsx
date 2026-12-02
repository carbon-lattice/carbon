import { createIcon } from "./create-icon";

/*
 * How a note is shown, and the parts of its header and stats bar.
 * Each is drawn on 16 by 16 in the frame of `Icon`.
 */

export const NoteWidthIcon = createIcon(
  "NoteWidthIcon",
  <path d="M2 3v10M14 3v10M4.5 8h7M6 6.5 4.5 8 6 9.5M10 6.5 11.5 8 10 9.5" />,
);

export const NoteBordersIcon = createIcon(
  "NoteBordersIcon",
  <path d="M3 2v12M13 2v12M5.5 5h5M5.5 8h5M5.5 11h3" />,
);

export const LineNumbersIcon = createIcon(
  "LineNumbersIcon",
  <path d="M2.5 3.5h1v4M2.5 7.5h2M2.5 10h2l-2 3h2M7 4.5h6.5M7 8h6.5M7 11.5h6.5" />,
);

export const InlineTitleIcon = createIcon(
  "InlineTitleIcon",
  <path d="M3.5 3.5h9M8 3.5v9M5.5 12.5h5" />,
);

/** A tick in a circle: saved. */
export const SaveStatusIcon = createIcon(
  "SaveStatusIcon",
  <>
    <circle cx="8" cy="8" r="6" />
    <path d="M5.5 8.25 7.25 10l3.25-3.75" />
  </>,
);

/** Words as dashes of their lengths, on two lines. */
export const WordCountIcon = createIcon(
  "WordCountIcon",
  <path d="M2 5.5h4M8 5.5h6M2 10.5h7M11 10.5h3" />,
);

/** A letter and the cursor after it. */
export const CharacterCountIcon = createIcon(
  "CharacterCountIcon",
  <path d="M2.5 13 6 3.5 9.5 13M3.75 9.5h4.5M12.5 3v10" />,
);

/** Arrows back and forward. */
export const HistoryIcon = createIcon(
  "HistoryIcon",
  <path d="M6.5 4.5 3 8l3.5 3.5M3 8h4M9.5 4.5 13 8l-3.5 3.5M13 8H9" />,
);

/** A wand, with sparks by its tip, as the format button. */
export const FormatNoteIcon = createIcon(
  "FormatNoteIcon",
  <path d="M2.5 13.5l7.25-7.25M8.5 5l2.5 2.5M11.5 1.75v2M10.5 2.75h2M13.75 5.5v2M12.75 6.5h2M5 2v1.5M4.25 2.75h1.5" />,
);

/** A keyboard, as the button of the formatting bar. */
export const KeyboardIcon = createIcon(
  "KeyboardIcon",
  <>
    <rect x="1.75" y="3.75" width="12.5" height="8.5" rx="1.5" />
    <path d="M4.25 6.5h.01M6.75 6.5h.01M9.25 6.5h.01M11.75 6.5h.01M5.5 8.5h.01M8 8.5h.01M10.5 8.5h.01M5.75 10.25h4.5" />
  </>,
);

/** An open book: how the note is shown. */
export const NoteModeIcon = createIcon(
  "NoteModeIcon",
  <path d="M8 4.5C6.5 3.5 4.5 3 2 3v9.5c2.5 0 4.5.5 6 1.5 1.5-1 3.5-1.5 6-1.5V3c-2.5 0-4.5.5-6 1.5zM8 4.5V14" />,
);

/** A clock. */
export const ReadingTimeIcon = createIcon(
  "ReadingTimeIcon",
  <>
    <circle cx="8" cy="8" r="6" />
    <path d="M8 4.75V8l2.25 1.5" />
  </>,
);

/** Code brackets: the note as its Markdown. */
export const SourceModeIcon = createIcon(
  "SourceModeIcon",
  <path d="M5 4.5 1.5 8 5 11.5M11 4.5 14.5 8 11 11.5M9.25 2.75l-2.5 10.5" />,
);

/** A pencil: the note in live preview. */
export const LiveModeIcon = createIcon(
  "LiveModeIcon",
  <path d="M10.5 2.75l2.75 2.75L5.5 13.25H2.75V10.5zM8.75 4.5l2.75 2.75" />,
);

/** An open book: the note to read. */
export const ReadingModeIcon = createIcon(
  "ReadingModeIcon",
  <path d="M8 4.25C6.5 3.1 4.5 2.75 1.75 2.75v9.75c2.75 0 4.75.35 6.25 1.5 1.5-1.15 3.5-1.5 6.25-1.5V2.75C11.5 2.75 9.5 3.1 8 4.25zM8 4.25V14" />,
);

/** Keys and values, a line below them: the properties of a note. */
export const NotePropertiesIcon = createIcon(
  "NotePropertiesIcon",
  <path d="M2.5 3.5h3M7.5 3.5h6M2.5 6.5h3M7.5 6.5h6M2 10h12M2.5 13h8" />,
);

/** A pointer clicking: interactive mode, planned and not made yet. */
export const InteractiveModeIcon = createIcon(
  "InteractiveModeIcon",
  <path d="M5.75 5.75l7.5 2.75-3.25 1.5-1.5 3.25zM5.25 1.75v1.5M1.75 5.25h1.5M2.75 2.75l1 1M7.75 2.75l-1 1M2.75 7.75l1-1" />,
);
