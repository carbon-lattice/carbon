import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  readStored,
  readStoredJson,
  removeStored,
  writeStored,
  writeStoredJson,
} from "./storage";

const original = globalThis.localStorage;
let items: Map<string, string>;

beforeEach(() => {
  items = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => items.set(key, value),
      removeItem: (key: string) => items.delete(key),
    },
  });
});

afterEach(() => {
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: original,
  });
});

describe("storage", () => {
  test("keeps text and JSON", () => {
    writeStored("a", "text");
    writeStoredJson("b", { open: true });
    expect(readStored("a")).toBe("text");
    expect(readStoredJson("b")).toEqual({ open: true });
    removeStored("a");
    expect(readStored("a")).toBeNull();
  });

  test("gives nothing for what is not JSON", () => {
    items.set("c", "{broken");
    expect(readStoredJson("c")).toBeNull();
  });

  test("forgets without storage instead of failing", () => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("no storage");
      },
    });
    expect(() => writeStored("a", "x")).not.toThrow();
    expect(readStored("a")).toBeNull();
    expect(readStoredJson("a")).toBeNull();
  });
});
