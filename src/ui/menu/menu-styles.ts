/*
 * The classes of the menus of the app, both those that open from a button
 * (`Menu` of base-ui) and those of the right click (`ContextMenu`). The
 * components in `Menu.tsx` apply them; use the classes alone only where
 * a part of base-ui has no component here.
 */

/** The positioner of a menu: above the page, no focus ring. */
export const menuPositioner = "z-50 outline-none";

/** The box of a menu. */
export const menuPopup =
  "min-w-56 rounded-md border border-line bg-bg p-1 text-ui text-fg shadow-dialog outline-none";

const itemBase =
  "flex h-7 cursor-default items-center gap-2 rounded-sm px-2 whitespace-nowrap outline-none select-none data-disabled:text-faint";

/**
 * An item of a menu: highlighted under the pointer or the keys, and
 * while the submenu it opens is open; faint when off.
 */
export const menuItem = `${itemBase} data-highlighted:bg-raise data-popup-open:bg-raise`;

/**
 * An item among `SpecialItems`: tinted gold, and more so when
 * highlighted.
 */
export const menuSpecialItem = `${itemBase} bg-special/10 data-highlighted:bg-special/22 data-popup-open:bg-special/22`;

/** The line between groups of items. */
export const menuSeparator = "mx-1 my-1 h-px bg-line";

/** A small heading over a group of items. */
export const menuLabel = "px-2 py-1 text-small text-muted";
