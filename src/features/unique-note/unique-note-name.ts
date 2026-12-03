/**
 * The name of a unique note made at `time`: the date and the minute, as
 * 202612031530 for 15:30 on 3 December 2026, as Obsidian names them, so
 * the notes sort in the order they were made. `n` above 0 tells apart
 * the notes made in one minute: 202612031530-1, then -2.
 */
export function uniqueNoteName(time: Date, n = 0): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const id = [
    time.getFullYear(),
    two(time.getMonth() + 1),
    two(time.getDate()),
    two(time.getHours()),
    two(time.getMinutes()),
  ].join("");
  return `${n === 0 ? id : `${id}-${n}`}.md`;
}
