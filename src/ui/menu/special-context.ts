import { createContext, useContext } from "react";

/** Whether the items here act on what the menu was opened on (`SpecialItems`). */
export const SpecialContext = createContext(false);

/** Whether the items here are among `SpecialItems`. */
export function useSpecialItems(): boolean {
  return useContext(SpecialContext);
}
