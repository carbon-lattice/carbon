import { Popover } from "@base-ui/react/popover";
import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
} from "react";
import { useT } from "../features/i18n/i18n";
import { hexToHsv, hsvToHex, readHex, type Hsv } from "./color";

/*
 * A color picker of our own, in place of the color dialog of the system
 * that `<input type="color">` opens (the one of GTK on Linux): a square
 * of saturation and value, a strip of hue, the code to read or type, and
 * the colors picked last.
 */

interface ColorPickerProps {
  /** The color now, `#rrggbb`. */
  value: string;
  /** Called on every change, while dragging too. */
  onChange: (color: string) => void;
  /** The colors picked last, the latest first. */
  recent: readonly string[];
  /** Called as the panel shuts with the color picked, if it changed. */
  onPicked: (color: string) => void;
  /** What it is for, as the panel is named. */
  label: string;
  /** The button that opens it, which takes its props and its ref. */
  children: ReactElement;
}

/** A button that opens the color picker in a panel beside it. */
export function ColorPicker({
  value,
  onChange,
  recent,
  onPicked,
  label,
  children,
}: ColorPickerProps) {
  const opened = useRef(value);
  return (
    <Popover.Root
      onOpenChange={(open) => {
        if (open) opened.current = value;
        else if (value !== opened.current) onPicked(value);
      }}
    >
      <Popover.Trigger render={children} />
      <Popover.Portal>
        {/* Above the dialog it opens from. */}
        <Popover.Positioner
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={8}
          className="z-60 outline-none"
        >
          <Popover.Popup
            aria-label={label}
            className="w-60 origin-(--transform-origin) rounded-lg border border-line bg-bg p-3 text-ui text-fg shadow-dialog outline-none transition-[opacity,scale] duration-100 ease-out select-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
            // Escape shuts the panel, not the dialog under it as well.
            onKeyDown={(event) => {
              if (event.key === "Escape") event.stopPropagation();
            }}
          >
            <ColorPanel value={value} onChange={onChange} recent={recent} />
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function ColorPanel({
  value,
  onChange,
  recent,
}: {
  value: string;
  onChange: (color: string) => void;
  recent: readonly string[];
}) {
  const t = useT();
  // Kept apart from the color: gray has no hue, and dragging through it
  // must not lose the one picked. A color set from outside, as a recent
  // one or a typed code, starts it anew.
  const [kept, setHsv] = useState(() => hexToHsv(value));
  const hsv = hsvToHex(kept) === value ? kept : hexToHsv(value);

  function change(next: Hsv) {
    setHsv(next);
    onChange(hsvToHex(next));
  }

  const hue = `hsl(${hsv.h} 100% 50%)`;
  return (
    <div className="flex flex-col gap-3">
      <DragArea
        className="h-36 rounded-md"
        style={{
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hue})`,
        }}
        onDrag={(x, y) => change({ ...hsv, s: x, v: 1 - y })}
      >
        <Knob x={hsv.s} y={1 - hsv.v} color={value} />
      </DragArea>
      <DragArea
        className="h-3 rounded-full"
        style={{
          background:
            "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
        }}
        onDrag={(x) => change({ ...hsv, h: Math.min(x * 360, 359.9) })}
      >
        <Knob x={hsv.h / 360} y={0.5} color={hue} />
      </DragArea>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="size-7 shrink-0 rounded-md border border-line"
          style={{ background: value }}
        />
        <HexField value={value} onChange={onChange} />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-small text-muted">{t("color.recent")}</span>
        {recent.length === 0 ? (
          <span className="text-small text-faint">{t("color.noRecent")}</span>
        ) : (
          <div className="grid grid-cols-8 gap-2">
            {recent.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={color}
                aria-pressed={color === value}
                className="aspect-square rounded-sm border border-black/10 ring-2 ring-offset-2 ring-offset-bg outline-none dark:border-white/10"
                style={
                  {
                    background: color,
                    "--tw-ring-color": color === value ? color : "transparent",
                  } as CSSProperties
                }
                onClick={() => onChange(color)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * An area dragged across: tells where the pointer is in it, 0 to 1 from
 * the left and from the top, as it is pressed and while it moves.
 */
function DragArea({
  className,
  style,
  onDrag,
  children,
}: {
  className: string;
  style: CSSProperties;
  onDrag: (x: number, y: number) => void;
  children: ReactElement;
}) {
  function drag(event: ReactPointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    onDrag(
      clamp((event.clientX - box.left) / box.width),
      clamp((event.clientY - box.top) / box.height),
    );
  }
  return (
    <div
      className={`relative cursor-pointer touch-none ${className}`}
      style={style}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) drag(event);
      }}
    >
      {children}
    </div>
  );
}

/** The ring that marks the point picked in a `DragArea`. */
function Knob({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute size-3.5 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.25),0_1px_3px_rgb(0_0_0/0.3)]"
      style={{ left: `${x * 100}%`, top: `${y * 100}%`, background: color }}
    />
  );
}

/**
 * The code of the color, to read or type: six digits are taken at once,
 * three as Enter is pressed or the field is left; anything else goes back
 * to the color then.
 */
function HexField({
  value,
  onChange,
}: {
  value: string;
  onChange: (color: string) => void;
}) {
  const t = useT();
  const [text, setText] = useState(value.slice(1));
  const [editing, setEditing] = useState(false);
  const shown = editing ? text : value.slice(1);
  return (
    <label className="flex h-7 min-w-0 flex-1 items-center gap-1 rounded-md border border-line-strong bg-panel px-2 focus-within:border-faint">
      <span className="text-faint">#</span>
      <input
        aria-label={t("color.hex")}
        spellCheck={false}
        maxLength={7}
        className="min-w-0 flex-1 bg-transparent font-mono uppercase outline-none"
        value={shown}
        onFocus={() => {
          setText(value.slice(1));
          setEditing(true);
        }}
        onBlur={() => {
          const color = readHex(text);
          if (color !== undefined && color !== value) onChange(color);
          setEditing(false);
        }}
        onChange={(event) => {
          setText(event.target.value.replace(/^#/, ""));
          const color = readHex(event.target.value);
          // Three digits are a color too, but more may be coming.
          if (
            color !== undefined &&
            event.target.value.replace(/^#/, "").length === 6
          ) {
            onChange(color);
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          const color = readHex(text);
          if (color !== undefined) onChange(color);
          event.currentTarget.blur();
        }}
      />
    </label>
  );
}
