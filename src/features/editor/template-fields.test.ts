import { describe, expect, test } from "bun:test";
import {
  CompletionContext,
  type CompletionResult,
} from "@codemirror/autocomplete";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { EditorState } from "@codemirror/state";
import { fieldInsert, suggestFields, templateFields } from "./template-fields";

/** The suggestions with the cursor where `|` is, the module on or off. */
function suggest(doc: string, on = true): CompletionResult | null {
  const pos = doc.indexOf("|");
  const state = EditorState.create({
    doc: doc.slice(0, pos) + doc.slice(pos + 1),
    selection: { anchor: pos },
    extensions: [
      markdown({ base: markdownLanguage }),
      on ? templateFields : [],
    ],
  });
  return suggestFields(new CompletionContext(state, pos, false));
}

/** The note after picking `label`, with "|" where the cursor goes. */
function pick(doc: string, label: string): string {
  const result = suggest(doc);
  if (result === null) throw new Error("No suggestions");
  const pos = doc.indexOf("|");
  const state = EditorState.create({
    doc: doc.slice(0, pos) + doc.slice(pos + 1),
    selection: { anchor: pos },
  });
  const after = state.update(
    fieldInsert(state, label, result.from, result.to ?? pos),
  ).state;
  const text = after.doc.toString();
  const cursor = after.selection.main.head;
  return `${text.slice(0, cursor)}|${text.slice(cursor)}`;
}

/** The text the list is narrowed by, from `from` to `to`. */
function narrowedBy(doc: string): string | undefined {
  const result = suggest(doc);
  if (result === null) return undefined;
  const text = doc.replace("|", "");
  return text.slice(result.from, result.to);
}

describe("suggestFields", () => {
  test("every field after {{, in order", () => {
    const result = suggest("On {{|");
    expect(result?.from).toBe(5);
    expect(result?.options.map((o) => o.label)).toEqual([
      "date",
      "time",
      "title",
      "cursor",
    ]);
  });

  test("narrowed by the name only, not the }} after it", () => {
    expect(narrowedBy("On {{|}}")).toBe("");
    expect(narrowedBy("On {{ti|}}")).toBe("ti");
    expect(narrowedBy("On {{ti|tle}}")).toBe("title");
  });

  test("picking one closes it, over the }} already there", () => {
    expect(pick("On {{|", "date")).toBe("On {{date}}|");
    expect(pick("On {{|}} and", "time")).toBe("On {{time}}| and");
    expect(pick("On {{ti|tle}}", "title")).toBe("On {{title}}|");
  });

  test("not without {{, in code, or with the module off", () => {
    expect(suggest("On {|")).toBeNull();
    expect(suggest("`{{|`")).toBeNull();
    expect(suggest("```\n{{|\n```")).toBeNull();
    expect(suggest("On {{|", false)).toBeNull();
  });
});
