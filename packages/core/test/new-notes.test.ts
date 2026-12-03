import { describe, expect, test } from "bun:test";
import { newNoteFolder, placeNewNote, Vault } from "../src/index";
import { createMemoryPlatform } from "./fakes";

async function openVault() {
  const platform = createMemoryPlatform({ "/v/a/b/Note.md": "" });
  const vault = await Vault.open("/v", platform);
  return { vault, fs: platform.fs };
}

describe("where new notes go", () => {
  test("the vault root until it is set", async () => {
    const { vault } = await openVault();
    expect(await vault.notes.newNoteLocation()).toEqual({ kind: "root" });
    expect(await vault.notes.newNotePath("Idea.md", "a/b/Note.md")).toBe(
      "Idea.md",
    );
    vault.close();
  });

  test("is kept in .carbon/config.json with what else it holds", async () => {
    const { vault, fs } = await openVault();
    await vault.attachments.setLocation({ kind: "noteFolder" });
    await vault.notes.setNewNoteLocation({ kind: "folder", folder: "inbox" });
    const config: unknown = JSON.parse(
      await fs.readText("/v/.carbon/config.json"),
    );
    expect(config).toEqual({
      id: vault.id,
      attachments: { kind: "noteFolder" },
      newNotes: { kind: "folder", folder: "inbox" },
    });
    expect(await vault.notes.newNotePath("Idea.md")).toBe("inbox/Idea.md");
    vault.close();
  });

  test("a name with folders of its own stays as it is", async () => {
    const { vault } = await openVault();
    await vault.notes.setNewNoteLocation({ kind: "folder", folder: "inbox" });
    expect(await vault.notes.newNotePath("projects/Idea.md")).toBe(
      "projects/Idea.md",
    );
    vault.close();
  });

  test.each([
    [{ kind: "root" } as const, "a/Note.md", ""],
    [{ kind: "folder", folder: "inbox/" } as const, null, "inbox"],
    [{ kind: "folder", folder: "/" } as const, null, ""],
    [{ kind: "folder", folder: "../out" } as const, null, ""],
    [{ kind: "noteFolder" } as const, "a/b/Note.md", "a/b"],
    [{ kind: "noteFolder" } as const, "Note.md", ""],
    [{ kind: "noteFolder" } as const, null, ""],
    [{ kind: "noteFolder" } as const, ".carbon/drafts/Draft.md", ""],
  ])("newNoteFolder(%p, %p) is %p", (location, current, expected) => {
    expect(newNoteFolder(location, current)).toBe(expected);
  });

  test("placeNewNote", () => {
    expect(placeNewNote("Idea.md", "")).toBe("Idea.md");
    expect(placeNewNote("Idea.md", "inbox")).toBe("inbox/Idea.md");
    expect(placeNewNote("p/Idea.md", "inbox")).toBe("p/Idea.md");
  });
});
