/*
 * Colors for the color picker: `#rrggbb` and HSV, in which the picker is
 * drawn (a square of saturation and value under a strip of hue).
 */

/** Hue in degrees, 0 to 360; saturation and value, 0 to 1. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

/**
 * A color as typed: `#rrggbb` or `#rgb`, the `#` may be left out. As
 * `#rrggbb`, lowercase; `undefined` for anything else.
 */
export function readHex(text: string): string | undefined {
  const value = text.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(value)) return `#${value}`;
  if (/^[0-9a-f]{3}$/.test(value)) {
    return `#${[...value].map((digit) => digit + digit).join("")}`;
  }
  return undefined;
}

/** `#rrggbb` as HSV. */
export function hexToHsv(hex: string): Hsv {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  let h = 0;
  if (delta > 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

/** HSV as `#rrggbb`. */
export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(5)}${channel(3)}${channel(1)}`;
}

/** Puts `color` first in a list of recent ones, `limit` long at most. */
export function withRecent(
  recent: readonly string[],
  color: string,
  limit: number,
): string[] {
  return [color, ...recent.filter((c) => c !== color)].slice(0, limit);
}
