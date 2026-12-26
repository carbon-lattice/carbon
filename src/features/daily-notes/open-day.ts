type Opener = (day: Date) => void;

const openers = new Set<Opener>();

/**
 * Asks for the daily note of `day`, from outside the workspace, as the
 * calendar in the top row: `useDailyNote` opens it.
 */
export function askForDay(day: Date): void {
  for (const open of openers) open(day);
}

/** Calls `open` for each day asked for, until the function returned is called. */
export function onDayAsked(open: Opener): () => void {
  openers.add(open);
  return () => {
    openers.delete(open);
  };
}
