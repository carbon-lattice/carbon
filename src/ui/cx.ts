/** Joins classes, leaving out the ones that are false, empty or missing. */
export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}
