import { Shortcut } from "../../../ui/Shortcut";
import { useCommandList } from "../../../features/commands/commands";
import { OPEN_PALETTE } from "../../../features/commands/use-command-palette";
import { CarbonMark } from "../../../features/brand/CarbonLogo";

/** The commands offered below the watermark, in this order. */
const WATERMARK_COMMANDS = [
  // Opens a note, or makes one by the name typed.
  "switcher.open",
  OPEN_PALETTE,
  "settings.open",
];

/**
 * The mark as a large shadow, a shade off the background, and below it a
 * few commands to start with: what the note area shows while no note is
 * open. `label` says so to screen readers.
 */
export function Watermark({ label }: { label: string }) {
  const all = useCommandList();
  const commands = WATERMARK_COMMANDS.flatMap(
    (id) => all.find((command) => command.id === id) ?? [],
  );
  // The commands are registered by effects, so the first frame has none:
  // shown then, the mark would stand alone in the middle and jump up as
  // they come in a moment later.
  const ready = commands.length > 0;
  return (
    <div
      className={`flex h-full flex-col items-center justify-center gap-8 px-8 ${
        ready ? "" : "invisible"
      }`}
    >
      <CarbonMark shadow className="h-auto w-[min(15rem,50%)] text-line" />
      <span className="sr-only">{label}</span>
      {ready && (
        <ul className="flex w-full max-w-72 flex-col gap-1.5">
          {commands.map((command) => (
            <li key={command.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-4 rounded-md px-2 py-1 text-muted outline-none hover:bg-raise hover:text-fg focus-visible:ring-1 focus-visible:ring-line-strong"
                onClick={command.run}
              >
                <span className="truncate">{command.title}</span>
                {command.shortcut !== undefined && (
                  <Shortcut text={command.shortcut} />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
