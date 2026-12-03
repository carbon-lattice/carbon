/** Whether the system asks for less motion: slides and glides are skipped. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
