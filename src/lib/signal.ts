import { useSyncExternalStore } from "react";

/**
 * Something that changes and tells who listens: the state of a module,
 * as whether a dialog is open or what is being dragged, kept in the
 * module and read by components through `useSignal`.
 */
export interface Signal {
  /** Calls `listener` on each change, until the function returned is called. */
  subscribe(listener: () => void): () => void;
  /** Tells every listener that the state changed. */
  notify(): void;
}

export function createSignal(): Signal {
  const listeners = new Set<() => void>();
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify() {
      for (const listener of listeners) listener();
    },
  };
}

/**
 * Reads the state behind `signal` in a component, drawn again as it
 * changes. `read` must give the same value while nothing changed.
 */
export function useSignal<T>(signal: Signal, read: () => T): T {
  return useSyncExternalStore(signal.subscribe, read);
}
