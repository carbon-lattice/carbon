import { describe, expect, test } from "bun:test";
import { Vault, VaultError } from "../src/index";
import { createMemoryPlatform } from "./fakes";

async function openVault(files: Record<string, string>) {
  const platform = createMemoryPlatform(
    Object.fromEntries(
      Object.entries(files).map(([path, text]) => [`/v/${path}`, text]),
    ),
  );
  await platform.fs.mkdir("/v");
  const vault = await Vault.open("/v", platform, { changeDelayMs: 5 });
  await vault.indexed();
  return vault;
}

describe("vault.properties", () => {
  test("lists the keys with their counts, but tags and aliases", async () => {
    const vault = await openVault({
      "a.md": "---\ntitle: A\nstatus: done\ntags: [x]\n---\n",
      "b.md": "---\nstatus: draft\naliases: [B]\n---\n",
      "c.md": "No properties",
    });
    expect(await vault.properties.all()).toEqual([
      { key: "status", count: 2 },
      { key: "title", count: 1 },
    ]);
    vault.close();
  });

  test("gives the notes of a key with their values, and sees saves", async () => {
    const vault = await openVault({
      "b.md": "---\nstatus: draft\n---\n",
      "a.md": "---\nstatus: done\nn: [1, 2]\n---\n",
    });
    expect(await vault.properties.notes("status")).toEqual([
      { path: "a.md", value: "done" },
      { path: "b.md", value: "draft" },
    ]);
    expect(await vault.properties.notes("n")).toEqual([
      { path: "a.md", value: [1, 2] },
    ]);
    await vault.notes.write("c.md", "---\nstatus: new\n---\n", null);
    await vault.indexed();
    expect((await vault.properties.notes("status")).length).toBe(3);
    vault.close();
  });

  test("renames a key in every note, keeping the rest", async () => {
    const vault = await openVault({
      "a.md": "---\n# Kept\nstatus: done\nn: 1\n---\n\nText",
      "b.md": "---\nstatus: draft\n---\n",
      "c.md": "---\nstatus: x\nstate: y\n---\n",
    });
    const result = await vault.properties.rename("status", "state");
    expect(result.updated).toEqual(["a.md", "b.md"]);
    // It has the new name already.
    expect(result.failed).toEqual(["c.md"]);
    expect(await vault.notes.read("a.md")).toBe(
      "---\n# Kept\nstate: done\nn: 1\n---\n\nText",
    );
    expect(await vault.properties.all()).toEqual([
      { key: "n", count: 1 },
      { key: "state", count: 3 },
      { key: "status", count: 1 },
    ]);
    vault.close();
  });

  test("refuses an empty name, tags and aliases", async () => {
    const vault = await openVault({ "a.md": "---\nx: 1\n---\n" });
    for (const name of [" ", "tags", "aliases"]) {
      expect(vault.properties.rename("x", name)).rejects.toBeInstanceOf(
        VaultError,
      );
    }
    vault.close();
  });
});
