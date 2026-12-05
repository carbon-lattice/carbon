import { describe, expect, test } from "bun:test";
import { Vault } from "../src/index";
import { createMemoryPlatform } from "./fakes";

async function openVault(config?: unknown) {
  const platform = createMemoryPlatform({
    "/v/Inbox.md": "",
    ...(config === undefined
      ? {}
      : { "/v/.carbon/config.json": JSON.stringify(config) }),
  });
  return Vault.open("/v", platform);
}

describe("vault.templates", () => {
  test("the root until set", async () => {
    const vault = await openVault();
    expect(await vault.templates.folder()).toBe("");
    vault.close();
  });

  test("keeps the folder, written as a path of the vault", async () => {
    const vault = await openVault();
    await vault.templates.setFolder("/Meta/Templates/");
    expect(await vault.templates.folder()).toBe("Meta/Templates");
    vault.close();
  });

  test("a folder out of the vault or of the wrong type is the root", async () => {
    for (const folder of ["../x", 7]) {
      const vault = await openVault({ templates: { folder } });
      expect(await vault.templates.folder()).toBe("");
      vault.close();
    }
  });
});
