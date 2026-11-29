import type { MessageKey } from "../i18n/i18n";
import { oneOf, preference } from "./preference";

/**
 * Where the tabs of the open notes are: a list in the sidebar, under its
 * button at the top of the toolbar, or a row above the note, as before.
 */
export type TabsPlacement = "side" | "top";

/** The places of the tabs, with the keys of their names. */
export const TABS_PLACEMENTS: readonly {
  value: TabsPlacement;
  label: MessageKey;
}[] = [
  { value: "side", label: "settings.tabsPlacement.side" },
  { value: "top", label: "settings.tabsPlacement.top" },
];

export const tabsPlacementPreference = preference<TabsPlacement>(
  "carbon.desktop.tabsPlacement",
  "side",
  oneOf(TABS_PLACEMENTS.map((placement) => placement.value)),
);
