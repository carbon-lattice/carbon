import { describe, expect, test } from "bun:test";
import { createSignal } from "./signal";

describe("createSignal", () => {
  test("tells its listeners until they stop listening", () => {
    const signal = createSignal();
    const heard: string[] = [];
    const stopA = signal.subscribe(() => heard.push("a"));
    signal.subscribe(() => heard.push("b"));
    signal.notify();
    stopA();
    signal.notify();
    expect(heard).toEqual(["a", "b", "b"]);
  });
});
