import { describe, expect, test } from "bun:test";
import {
  EMPTY_HISTORY,
  takeLast,
  undoesNoteDeletion,
  UNDO_LIMIT,
  withChange,
  withDone,
  type Undoable,
} from "./tree-history";

const move = (n: number): Undoable => ({
  kind: "move",
  from: `a${n}`,
  to: `b${n}`,
  folder: false,
});

describe("tree history", () => {
  test("a new change clears what was taken back", () => {
    const history = { undo: [move(1)], redo: [move(2)] };
    expect(withChange(history, move(3))).toEqual({
      undo: [move(1), move(3)],
      redo: [],
    });
  });

  test("keeps the latest changes only", () => {
    let history = EMPTY_HISTORY;
    for (let n = 0; n < UNDO_LIMIT + 5; n++) {
      history = withChange(history, move(n));
    }
    expect(history.undo).toHaveLength(UNDO_LIMIT);
    expect(history.undo[0]).toEqual(move(5));
  });

  test("undo takes the last change and puts it on redo once done", () => {
    const taken = takeLast({ undo: [move(1), move(2)], redo: [] }, "undo");
    expect(taken?.change).toEqual(move(2));
    expect(taken?.history).toEqual({ undo: [move(1)], redo: [] });
    expect(withDone(taken!.history, "undo", taken!.change)).toEqual({
      undo: [move(1)],
      redo: [move(2)],
    });
  });

  test("tells a note deleted from its menu, while it is the last", () => {
    const deleted: Undoable = {
      kind: "delete",
      path: "a.md",
      id: "1",
      folder: false,
    };
    const fromNote = { ...deleted, fromNote: true };
    expect(undoesNoteDeletion(EMPTY_HISTORY)).toBe(false);
    expect(undoesNoteDeletion({ undo: [deleted], redo: [] })).toBe(false);
    expect(undoesNoteDeletion({ undo: [fromNote], redo: [] })).toBe(true);
    expect(undoesNoteDeletion({ undo: [fromNote, move(1)], redo: [] })).toBe(
      false,
    );
  });

  test("nothing to take", () => {
    expect(takeLast(EMPTY_HISTORY, "redo")).toBeNull();
  });
});
