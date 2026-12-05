import { createIcon } from "./create-icon";

/*
 * The groups of the settings dialog. Each is drawn on 16 by 16 in the
 * frame of `Icon`.
 */

/** Two sliders: the general settings. */
export const GeneralIcon = createIcon(
  "GeneralIcon",
  <>
    <path d="M2.5 4.5h7M12.5 4.5h1M2.5 11.5h1M6.5 11.5h7" />
    <circle cx="11" cy="4.5" r="1.5" />
    <circle cx="5" cy="11.5" r="1.5" />
  </>,
);

/** A circle half filled: light and dark. */
export const AppearanceIcon = createIcon(
  "AppearanceIcon",
  <>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor" />
  </>,
);

/** A capital and a small a: the fonts. */
export const FontsIcon = createIcon(
  "FontsIcon",
  <>
    <path d="M1.5 12.5 5 3.5l3.5 9M2.85 9.5h4.3" />
    <circle cx="12" cy="10.75" r="1.75" />
    <path d="M13.75 8.75v3.75" />
  </>,
);

/** A page with its corner folded: the notes. */
export const NotesIcon = createIcon(
  "NotesIcon",
  <path d="M4 2.5h5l3 3v8H4zM9 2.5v3h3M6 8.5h4M6 11h4" />,
);

/** A pencil: the editor. */
export const EditorIcon = createIcon(
  "EditorIcon",
  <path d="M10.5 2.5l3 3L6 13H3v-3zM9 4l3 3" />,
);

/** A keyboard: the shortcuts. */
export const ShortcutsIcon = createIcon(
  "ShortcutsIcon",
  <>
    <rect x="1.5" y="4" width="13" height="8" rx="1.5" />
    <path d="M4.25 6.75h.01M6.75 6.75h.01M9.25 6.75h.01M11.75 6.75h.01M5 9.5h6" />
  </>,
);

/** Two arrows chasing each other round: the sync between devices. */
export const SyncIcon = createIcon(
  "SyncIcon",
  <path d="M13.5 6.5a5.5 5.5 0 0 0-9.9-2.1L2.5 5.5M2.5 2.5v3h3M2.5 9.5a5.5 5.5 0 0 0 9.9 2.1l1.1-1.1M13.5 13.5v-3h-3" />,
);

/** A page with a gap to fill in each line: a template. */
export const TemplatesIcon = createIcon(
  "TemplatesIcon",
  <>
    <path d="M4 1.5h5.5L13 5v8a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 13V3a1.5 1.5 0 0 1 1-1.5z" />
    <path d="M9.5 1.5V5H13M5.5 8h1.5M9 8h1.5M5.5 11h5" />
  </>,
);

/** Four blocks, one set apart: parts of the app that can be turned off. */
export const ModulesIcon = createIcon(
  "ModulesIcon",
  <>
    <rect x="2" y="2" width="5" height="5" rx="1" />
    <rect x="2" y="9" width="5" height="5" rx="1" />
    <rect x="9" y="9" width="5" height="5" rx="1" />
    <rect
      x="9.5"
      y="1.5"
      width="5"
      height="5"
      rx="1"
      transform="rotate(15 12 4)"
    />
  </>,
);
