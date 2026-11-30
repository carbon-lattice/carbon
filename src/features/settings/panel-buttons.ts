import { preference } from "./preference";

/** A side panel: the sidebar at the left, or the panel at the right. */
export type PanelSide = "left" | "right";

/**
 * The sides whose button in the top row is hidden, from the menu of the
 * right button on that row. The panel still opens by its shortcut and
 * from the palette.
 */
export const hiddenPanelButtonsPreference = preference<readonly PanelSide[]>(
  "carbon.desktop.hiddenPanelButtons",
  [],
  (stored) => {
    try {
      const value: unknown = JSON.parse(stored);
      return Array.isArray(value) &&
        value.every((side) => side === "left" || side === "right")
        ? (value as PanelSide[])
        : undefined;
    } catch {
      return undefined;
    }
  },
  (value) => JSON.stringify(value),
);

/** Shows the button of the panel at `side` in the top row, or hides it. */
export function setPanelButtonShown(side: PanelSide, shown: boolean): void {
  const hidden = hiddenPanelButtonsPreference
    .get()
    .filter((other) => other !== side);
  hiddenPanelButtonsPreference.set(shown ? hidden : [...hidden, side]);
}
