import { CarbonMark } from "../../../features/brand/CarbonLogo";

/**
 * The Carbon mark in the top left corner of the window, over the top row
 * of the layout, as the window buttons are in the top right one. The row
 * drags the window by the mark too. The element at the left end of that
 * row leaves `APP_MARK_ROOM` free for it; a line at its right side sets it
 * off from what comes after, the tabs.
 */
export function AppMark() {
  return (
    <div className="fixed top-0 left-0 z-40 flex h-bar border-b border-line bg-panel">
      <div
        data-tauri-drag-region
        className="flex size-bar items-center justify-center border-r border-line"
      >
        {/* The drag region is the element under the pointer: not the mark. */}
        <CarbonMark className="pointer-events-none h-5.5 w-auto" />
      </div>
    </div>
  );
}
