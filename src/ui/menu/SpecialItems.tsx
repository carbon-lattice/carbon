import type { ReactNode } from "react";
import { SpecialContext } from "./special-context";

/**
 * Items that act on what the menu was opened on, as a table or a link:
 * their icons are gold and their background tinted gold, apart from the
 * usual items. Through the context, so the items of a submenu, in a
 * portal of their own, are gold too.
 */
export function SpecialItems({ children }: { children: ReactNode }) {
  return <SpecialContext.Provider value>{children}</SpecialContext.Provider>;
}
