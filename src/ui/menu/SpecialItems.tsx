import type { ReactNode } from "react";
import { SpecialContext } from "./special-context";

/**
 * Items that act on what the menu was opened on, as a table or a link:
 * their icons are in the accent color, apart from the usual items.
 * Through the context, so those of a submenu, in a portal of its own, are
 * too.
 */
export function SpecialItems({ children }: { children: ReactNode }) {
  return <SpecialContext.Provider value>{children}</SpecialContext.Provider>;
}
