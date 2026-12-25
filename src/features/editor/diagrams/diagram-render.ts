/*
 * Diagrams drawn with Mermaid, which is loaded when a note first shows
 * one: a note without diagrams pays nothing for it.
 */
import type { Mermaid } from "mermaid";

/** The colors and the font a diagram is drawn with, those of the app. */
interface Look {
  dark: boolean;
  bg: string;
  panel: string;
  raise: string;
  line: string;
  fg: string;
  muted: string;
  /** Fills of the parts of a whole, as of a pie, that must differ. */
  parts: string[];
  font: string;
}

/** The hues of the parts: those of callouts, made for both themes. */
const HUES = ["blue", "orange", "green", "purple", "teal", "red", "gray"];

/** `#rgb`, as a build shortens `#rrggbb` in the styles, back in full. */
function fullHex(color: string): string {
  return color.length === 4 ? color.replace(/[^#]/g, "$&$&") : color;
}

/** `color` on `under`, both in hex, at 40%: text stays readable on it. */
export function tinted(color: string, under: string): string {
  const channel = (hex: string, at: number) =>
    parseInt(fullHex(hex).slice(at, at + 2), 16);
  const mixed = [1, 3, 5].map((at) =>
    Math.round(channel(color, at) * 0.4 + channel(under, at) * 0.6)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${mixed.join("")}`;
}

/** The look where `at` is: a note on paper is light in a dark app. */
function lookAt(at: Element): Look {
  const style = getComputedStyle(
    at.isConnected ? at : document.documentElement,
  );
  const token = (name: string) => style.getPropertyValue(name).trim();
  return {
    dark: style.colorScheme === "dark",
    bg: token("--cb-bg"),
    panel: token("--cb-panel"),
    raise: token("--cb-raise"),
    line: token("--cb-line-strong"),
    fg: token("--cb-fg"),
    muted: token("--cb-muted"),
    parts: HUES.map((hue) =>
      tinted(token(`--cb-callout-${hue}`), token("--cb-bg")),
    ),
    font: getComputedStyle(document.body).fontFamily,
  };
}

/** The diagrams drawn last, by their look and text; the oldest go first. */
const drawn = new Map<string, string>();
const KEPT = 50;

const keyOf = (look: Look, text: string) => JSON.stringify([look, text]);

/** The diagram of `text` as SVG if it was drawn before in the look at `at`. */
export function drawnDiagram(text: string, at: Element): string | null {
  return drawn.get(keyOf(lookAt(at), text)) ?? null;
}

let count = 0;
/** One at a time: Mermaid has one look, set before each is drawn. */
let queue: Promise<unknown> = Promise.resolve();

/** Draws `text` as SVG in the look at `at`; rejects with what is wrong with it. */
export function drawDiagram(text: string, at: Element): Promise<string> {
  const next = queue.then(async () => {
    const look = lookAt(at);
    const key = keyOf(look, text);
    const before = drawn.get(key);
    if (before !== undefined) return before;
    const { default: mermaid } = await import("mermaid");
    setLook(mermaid, look);
    const { svg } = await mermaid.render(`cm-diagram-${count++}`, text);
    drawn.set(key, svg);
    for (const old of drawn.keys()) {
      if (drawn.size <= KEPT) break;
      drawn.delete(old);
    }
    return svg;
  });
  queue = next.catch(() => {});
  return next;
}

function setLook(mermaid: Mermaid, look: Look): void {
  mermaid.initialize({
    startOnLoad: false,
    // A note may come from anyone: no scripts, no clicks.
    securityLevel: "strict",
    // What is wrong is told by the widget, not drawn into the page.
    suppressErrorRendering: true,
    // Text as SVG text: WebKit misplaces HTML inside an SVG.
    htmlLabels: false,
    theme: "base",
    fontFamily: look.font,
    themeVariables: {
      darkMode: look.dark,
      background: look.bg,
      fontFamily: look.font,
      fontSize: "14px",
      primaryColor: look.raise,
      primaryTextColor: look.fg,
      primaryBorderColor: look.line,
      secondaryColor: look.panel,
      tertiaryColor: look.panel,
      lineColor: look.muted,
      textColor: look.fg,
      dropShadow: "none",
      useGradient: false,
      ...partColors(look),
    },
  });
}

/** The colors of parts as Mermaid names them: twelve of each kind. */
function partColors({ parts, bg, fg }: Look): Record<string, string> {
  const colors: Record<string, string> = {
    pieStrokeColor: bg,
    pieOuterStrokeColor: bg,
  };
  for (let i = 0; i < 12; i++) {
    const part = parts[i % parts.length]!;
    colors[`pie${i + 1}`] = part;
    colors[`cScale${i}`] = part;
    colors[`cScaleLabel${i}`] = fg;
    if (i > 7) continue;
    colors[`git${i}`] = part;
    colors[`gitBranchLabel${i}`] = fg;
  }
  return colors;
}

/** Calls `listener` when the look may have changed; returns its stop. */
export function onLookChange(listener: () => void): () => void {
  listeners.add(listener);
  watchLook();
  return () => listeners.delete(listener);
}

const listeners = new Set<() => void>();
let watching = false;

function watchLook(): void {
  if (watching) return;
  watching = true;
  const tell = () => {
    for (const listener of [...listeners]) listener();
  };
  // The theme of the settings (`useTheme`), and the one of the system.
  new MutationObserver(tell).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", tell);
}
