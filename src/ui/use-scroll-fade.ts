import { useEffect, useState, type CSSProperties, type RefObject } from "react";

/** How tall the fade at a scrolled edge is. */
const FADE = "24px";

/** Which edges of a scrolled box have more beyond them. */
export interface Fade {
  top: boolean;
  bottom: boolean;
}

/**
 * Which edges of `box` have more to scroll to, kept up as it scrolls, as
 * it changes size and as what is in it does.
 */
export function useScrollFade(box: RefObject<HTMLElement | null>): Fade {
  const [fade, setFade] = useState<Fade>({ top: false, bottom: false });
  useEffect(() => {
    const element = box.current;
    if (element === null) return;
    const update = () => {
      const top = element.scrollTop > 0;
      const bottom =
        element.scrollTop + element.clientHeight < element.scrollHeight - 1;
      setFade((old) =>
        old.top === top && old.bottom === bottom ? old : { top, bottom },
      );
    };
    update();
    element.addEventListener("scroll", update, { passive: true });
    const resized = new ResizeObserver(update);
    resized.observe(element);
    const changed = new MutationObserver(update);
    changed.observe(element, { childList: true });
    return () => {
      element.removeEventListener("scroll", update);
      resized.disconnect();
      changed.disconnect();
    };
  }, [box]);
  return fade;
}

/**
 * The mask that fades what scrolls out at the edges `fade` names, for a
 * box with no scroll bar.
 */
export function fadeMask({ top, bottom }: Fade): CSSProperties | undefined {
  if (!top && !bottom) return undefined;
  const mask = `linear-gradient(to bottom, ${top ? `transparent, black ${FADE}` : "black"}, ${
    bottom ? `black calc(100% - ${FADE}), transparent` : "black"
  })`;
  return { maskImage: mask, WebkitMaskImage: mask };
}
