/*
 * The classes of the buttons of the app, shared so the same kind of
 * button looks the same everywhere. Each is a full set of classes: add a
 * size or a margin after it where needed, as `${secondaryButton} mt-1`.
 */

/**
 * A square with an icon: the buttons of the row at the top of a view of
 * the sidebar (sorting, new note), the close button of a dialog header.
 */
export const toolButton =
  "flex size-8 shrink-0 items-center justify-center rounded-md text-muted outline-none transition-colors duration-100 hover:bg-selected hover:text-fg focus-visible:ring-1 focus-visible:ring-line-strong disabled:pointer-events-none disabled:opacity-40";

/**
 * A square with an icon in a bar, as the one above a note: lit while its
 * menu is open, faint while it cannot be used.
 */
export const barButton =
  "flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-100 hover:bg-selected hover:text-fg data-popup-open:bg-selected data-popup-open:text-fg disabled:pointer-events-none disabled:opacity-40";

/** A button with a frame, in a dialog or a card: "Retry", "Copy". */
export const secondaryButton =
  "h-7 shrink-0 rounded-md border border-line-strong bg-panel px-3 outline-none hover:bg-raise focus-visible:ring-1 focus-visible:ring-line-strong disabled:opacity-50 disabled:hover:bg-panel";

/** A button of text alone, as "Clear all" in a header. */
export const textButton =
  "h-7 rounded-md px-2 text-muted outline-none hover:bg-selected hover:text-fg focus-visible:ring-1 focus-visible:ring-line-strong";

/** The button that does what a dialog is for: "Install", "Keep mine". */
export const solidButton =
  "h-7 rounded-md bg-solid px-3 font-medium text-on-solid outline-none focus-visible:ring-2 focus-visible:ring-line-strong";

/**
 * The larger buttons at the foot of a dialog that asks before doing
 * something that cannot be undone: the safe answer, a second one, and
 * the one that deletes or resets.
 */
const dialogButtonBase =
  "h-8 rounded-md px-3 outline-none focus-visible:ring-2 focus-visible:ring-line-strong";

export const dialogButton = {
  plain: `${dialogButtonBase} border border-line-strong hover:bg-raise`,
  raised: `${dialogButtonBase} bg-raise hover:bg-selected`,
  danger: `${dialogButtonBase} bg-danger text-on-danger`,
} as const;
