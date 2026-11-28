import { useAccent } from "./accent";
import { useTheme } from "./use-theme";

/**
 * Applies the theme and the accent color and makes the theme commands work
 * for the whole app; draws nothing.
 */
export function ThemeSwitch() {
  useTheme();
  useAccent();
  return null;
}
