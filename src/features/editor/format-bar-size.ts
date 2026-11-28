import { oneOf, preference } from "../settings/preference";

/** How large the formatting bar is drawn: its buttons and their icons. */
export type FormatBarSize = "small" | "medium" | "large";

/** The sizes, from the smallest, as the menu of the bar offers them. */
export const FORMAT_BAR_SIZES: readonly FormatBarSize[] = [
  "small",
  "medium",
  "large",
];

/** The size of the formatting bar: its menu and Ctrl with the wheel set it. */
export const formatBarSizePreference = preference<FormatBarSize>(
  "carbon.formatBar.size",
  "medium",
  oneOf(FORMAT_BAR_SIZES),
);

/** One size up (1) or down (-1), stopping at the ends. */
export function stepFormatBarSize(steps: 1 | -1): void {
  const at = FORMAT_BAR_SIZES.indexOf(formatBarSizePreference.get()) + steps;
  const next = FORMAT_BAR_SIZES[at];
  if (next !== undefined) formatBarSizePreference.set(next);
}
