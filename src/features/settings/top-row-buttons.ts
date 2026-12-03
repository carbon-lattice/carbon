import { preference } from "./preference";

/** A side panel: the sidebar at the left, or the panel at the right. */
export type PanelSide = "left" | "right";

/**
 * A button of the top row that can be hidden: the start page in the left
 * corner; the graph, the calendar, the notifications, the buttons of the
 * side panels by their side and the dev tools in the right one.
 */
export type TopRowButtonId =
  "home" | "graph" | "calendar" | "notifications" | PanelSide | "dev";

const IDS: readonly string[] = [
  "home",
  "graph",
  "calendar",
  "notifications",
  "left",
  "right",
  "dev",
] satisfies readonly TopRowButtonId[];

/**
 * The buttons of the top row that are hidden, from the menu of the right
 * button on that row. What they do stays in the palette and on its keys.
 * Stored where only the buttons of the panels could be hidden.
 */
export const hiddenTopRowButtonsPreference = preference<
  readonly TopRowButtonId[]
>(
  "carbon.desktop.hiddenPanelButtons",
  [],
  (stored) => {
    try {
      const value: unknown = JSON.parse(stored);
      return Array.isArray(value) &&
        value.every((id) => typeof id === "string" && IDS.includes(id))
        ? (value as TopRowButtonId[])
        : undefined;
    } catch {
      return undefined;
    }
  },
  (value) => JSON.stringify(value),
);

/** Shows the button `id` in the top row, or hides it. */
export function setTopRowButtonShown(id: TopRowButtonId, shown: boolean): void {
  const hidden = hiddenTopRowButtonsPreference
    .get()
    .filter((other) => other !== id);
  hiddenTopRowButtonsPreference.set(shown ? hidden : [...hidden, id]);
}
