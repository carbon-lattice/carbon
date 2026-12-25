/**
 * Whether the first line of a note is a heading that says its name: it
 * would stand on the paper twice, one under the other.
 */
export function startsWithName(text: string, name: string): boolean {
  const heading = /^\s*# +(.*?)[ \t]*#*[ \t]*(?:\n|$)/.exec(text)?.[1];
  return heading?.trim().toLowerCase() === name.trim().toLowerCase();
}
