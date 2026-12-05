import { useRef, useState } from "react";
import { Tooltip } from "./Tooltip";

/**
 * A line of text cut short with "…" when it has not the room, as a long
 * name of a setting: the whole of it shows in a tooltip on hover then, and
 * only then. Whether it is cut is measured as the tooltip is about to open,
 * so it follows the width of the moment, as of a resized window.
 */
export function TruncatedText({
  text,
  className = "",
  side,
}: {
  text: string;
  className?: string;
  /** Where the tooltip shows, if there is room: below by default. */
  side?: "top" | "bottom" | "left" | "right";
}) {
  const span = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(false);
  return (
    <Tooltip
      label={text}
      side={side}
      hoverOnly
      disabled={!cut}
      onOpenChange={(open) => {
        const element = span.current;
        if (open && element !== null) {
          setCut(element.scrollWidth > element.clientWidth);
        }
      }}
    >
      <span ref={span} className={`min-w-0 truncate ${className}`}>
        {text}
      </span>
    </Tooltip>
  );
}
