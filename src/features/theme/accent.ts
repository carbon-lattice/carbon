import { useLayoutEffect } from "react";
import type { MessageKey } from "../i18n/i18n";
import { preference } from "../settings/preference";
import { withRecent } from "../../ui/color";

/*
 * The accent color of the app: a switch that is on, a done task,
 * selected text. By default it is teal, set in each theme (`--cb-accent-default`
 * in tokens.css), though one color for both now. A color the user picks
 * is the same in both themes.
 */

/** A color as `#rrggbb`, lowercase; `undefined` for anything else. */
export function parseHexColor(value: string): string | undefined {
  return /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : undefined;
}

/**
 * The default accent, as in tokens.css (`--cb-accent-default`): where the
 * color picker starts.
 */
export const DEFAULT_ACCENT = "#00a896";

/** The accent the user picked, or `null` for the default teal. */
export const accentPreference = preference<string | null>(
  "carbon.accent",
  null,
  parseHexColor,
  (value) => value ?? "",
);

/**
 * Whether links and tags are drawn in the accent color rather than the
 * quiet blue of `--cb-link`: `data-accent-links` on the root element
 * (tokens.css). On until turned off.
 */
export const accentLinksPreference = preference<boolean>(
  "carbon.accent.links",
  true,
  (stored) =>
    stored === "true" ? true : stored === "false" ? false : undefined,
);

/** How many colors of their own the settings remember. */
const RECENT_LIMIT = 8;

/** The colors picked last in the color picker, the latest first. */
export const recentAccentsPreference = preference<readonly string[]>(
  "carbon.accent.recent",
  [],
  (stored) => {
    try {
      const value: unknown = JSON.parse(stored);
      if (!Array.isArray(value)) return undefined;
      return value
        .flatMap((item) =>
          typeof item === "string" ? (parseHexColor(item) ?? []) : [],
        )
        .slice(0, RECENT_LIMIT);
    } catch {
      return undefined;
    }
  },
  (value) => JSON.stringify(value),
);

/** Remembers a color picked in the color picker, first among the recent. */
export function rememberAccent(color: string): void {
  recentAccentsPreference.set(
    withRecent(recentAccentsPreference.get(), color, RECENT_LIMIT),
  );
}

/** The colors the settings offer besides the default and a custom one. */
export const ACCENT_SWATCHES: readonly { color: string; label: MessageKey }[] =
  [
    { color: "#3b82f6", label: "settings.accent.blue" },
    { color: "#8b5cf6", label: "settings.accent.violet" },
    { color: "#e0457b", label: "settings.accent.pink" },
    { color: "#f97316", label: "settings.accent.orange" },
    { color: "#22a559", label: "settings.accent.green" },
  ];

/**
 * The color of text and marks drawn on `color`: dark on a light one,
 * white on a dark one.
 */
export function onAccentColor(color: string): string {
  const channel = (offset: number) => {
    const value = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance =
    0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  // Contrast with white and with #0e0f10 are even near L = 0.19, but white
  // reads better on a mid tone, as blue or green.
  return luminance > 0.3 ? "#0e0f10" : "#ffffff";
}

/**
 * Puts the accent the user picked on the root element, over the default,
 * and marks the root when links take the accent.
 */
export function useAccent(): void {
  const accent = accentPreference.use();
  const accentLinks = accentLinksPreference.use();
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (accentLinks) root.dataset.accentLinks = "";
    else delete root.dataset.accentLinks;
  }, [accentLinks]);
  // Before the paint, as the theme.
  useLayoutEffect(() => {
    const style = document.documentElement.style;
    if (accent === null) {
      style.removeProperty("--cb-accent");
      style.removeProperty("--cb-on-accent");
    } else {
      style.setProperty("--cb-accent", accent);
      style.setProperty("--cb-on-accent", onAccentColor(accent));
    }
  }, [accent]);
}
