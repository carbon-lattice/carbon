/** The side of the checkbox of a task, in the size of the note text. */
export const TASK_BOX = 1.15;

/** The room after the box, besides the space before the text. */
export const TASK_GAP = 0.2;

/** The widths of what a task starts with in Inter, in the size of the font. */
const WIDTHS: Record<string, number> = {
  "-": 0.46,
  "*": 0.501,
  "+": 0.6616,
  " ": 0.2812,
  "[": 0.3647,
  "]": 0.3647,
  x: 0.5459,
  X: 0.6821,
};

/**
 * How far `text`, the "- [ ]" of a task, is moved to end where the checkbox
 * does, in the size of its font: the text after it stays where it is as one
 * takes the place of the other. To the left where it is wider than the box,
 * into the margin.
 */
export function rawTaskShift(text: string): number {
  const width = [...text].reduce(
    (sum, letter) => sum + (WIDTHS[letter] ?? WIDTHS[" "]),
    0,
  );
  return +(TASK_BOX + TASK_GAP - width).toFixed(4);
}
