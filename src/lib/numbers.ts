/** `value` kept between `min` and `max`, both ends in. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
