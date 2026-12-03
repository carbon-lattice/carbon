/*
 * What the app keeps in the storage of the WebView (localStorage): small
 * per-machine state, as the width of a panel. The storage may be missing
 * or full: reading gives nothing then, and writing is skipped, so the app
 * only forgets.
 */

/** The text stored under `key`, or `null`. */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The value stored as JSON under `key`, or `null` if none or unreadable. */
export function readStoredJson(key: string): unknown {
  const text = readStored(key);
  if (text === null) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/** Stores `text` under `key`. */
export function writeStored(key: string, text: string): void {
  try {
    localStorage.setItem(key, text);
  } catch {
    // No storage, or full: the value is only forgotten.
  }
}

/** Stores `value` as JSON under `key`. */
export function writeStoredJson(key: string, value: unknown): void {
  writeStored(key, JSON.stringify(value));
}

/** Takes away what is stored under `key`. */
export function removeStored(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to take away without storage.
  }
}
