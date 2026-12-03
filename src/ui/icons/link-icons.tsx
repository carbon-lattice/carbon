import { createIcon } from "./create-icon";

/*
 * Links and code.
 * Each is drawn on 16 by 16 in the frame of `Icon`.
 */

/** An arrow out of a box: to another app. */
export const OpenLinkIcon = createIcon(
  "OpenLinkIcon",
  <path d="M9 2h5v5M14 2 7.5 8.5M12 9.5V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3.5" />,
);

/** Two brackets either side: a link to a note. */
export const WikiLinkIcon = createIcon(
  "WikiLinkIcon",
  <path d="M4.5 3H2.5v10h2M6.5 5H5v6h1.5M11.5 3h2v10h-2M9.5 5H11v6H9.5" />,
);

/** Two links of a chain. */
export const LinkIcon = createIcon(
  "LinkIcon",
  <path d="M6.75 9.25a2.75 2.75 0 0 0 3.9 0l2.1-2.1a2.75 2.75 0 0 0-3.9-3.9l-.6.6M9.25 6.75a2.75 2.75 0 0 0-3.9 0l-2.1 2.1a2.75 2.75 0 0 0 3.9 3.9l.6-.6" />,
);

/** An envelope. */
export const EmailIcon = createIcon(
  "EmailIcon",
  <>
    <rect x="1.5" y="3" width="13" height="10" rx="1.5" />
    <path d="m2 4 6 5 6-5" />
  </>,
);

/** The brackets of code. */
export const CodeIcon = createIcon(
  "CodeIcon",
  <path d="M5.5 4 1.5 8l4 4M10.5 4l4 4-4 4" />,
);

/** A line of text with the cursor at its end. */
export const CodeLineIcon = createIcon(
  "CodeLineIcon",
  <path d="M2 8h8.5M13 4.5v7M2 4.5h4M2 11.5h6" />,
);
