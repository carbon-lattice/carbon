import { useLayoutEffect, useRef, type ReactNode } from "react";
import { CarbonMark } from "../../../features/brand/CarbonLogo";

/**
 * The Carbon mark in the top left corner of the window, over the top row
 * of the layout, as the window buttons are in the top right one, and
 * after it `home`, the button of the start page, while a vault is open.
 * The row drags the window by the mark too. The element at the left end
 * of that row leaves `APP_MARK_ROOM` free for them, as wide as they are
 * (`--cb-mark-room`); a line at the right side of each sets it off from
 * what comes after, the tabs at the end.
 */
export function AppMark({ home }: { home?: ReactNode }) {
  const group = useRef<HTMLDivElement>(null);

  // The room the top row leaves: as wide as the corner is now. Before the
  // paint, so the row never runs under it.
  useLayoutEffect(() => {
    const element = group.current;
    if (element === null) return;
    const { style } = document.documentElement;
    const measure = () =>
      style.setProperty("--cb-mark-room", `${element.offsetWidth}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
      style.removeProperty("--cb-mark-room");
    };
  }, []);

  return (
    <div
      ref={group}
      className="fixed top-0 left-0 z-40 flex h-bar border-b border-line bg-panel"
    >
      <div
        data-tauri-drag-region
        className="flex size-bar items-center justify-center border-r border-line"
      >
        {/* The drag region is the element under the pointer: not the mark. */}
        <CarbonMark className="pointer-events-none h-5.5 w-auto" />
      </div>
      {home !== undefined && (
        <div className="flex border-r border-line px-1.5">{home}</div>
      )}
    </div>
  );
}
