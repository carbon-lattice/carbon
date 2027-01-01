import type { MessageKey } from "../i18n/i18n";
import { oneOf, preference } from "../settings/preference";

/** What opens a file from the file tree: one click, or a double one. */
export type OpenClick = "single" | "double";

export const OPEN_CLICKS: readonly { value: OpenClick; label: MessageKey }[] = [
  { value: "single", label: "settings.openClick.single" },
  { value: "double", label: "settings.openClick.double" },
];

/**
 * One click until the other is chosen. With a double one, a click only
 * selects the file. Folders open and close with one click either way.
 */
export const openClickPreference = preference<OpenClick>(
  "carbon.fileTree.openClick",
  "single",
  oneOf(OPEN_CLICKS.map((option) => option.value)),
);
