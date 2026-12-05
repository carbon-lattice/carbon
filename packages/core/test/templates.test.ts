import { describe, expect, test } from "bun:test";
import { DEFAULT_TEMPLATE_SETTINGS, formatDate, Vault } from "../src/index";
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

  test("the formats of the date and time by default", async () => {
    const vault = await openVault();
    expect(await vault.templates.settings()).toEqual(DEFAULT_TEMPLATE_SETTINGS);
    vault.close();
  });

  test("an empty format or one of the wrong type is the default", async () => {
    const vault = await openVault({
      templates: { dateFormat: " ", timeFormat: 5 },
    });
    expect(await vault.templates.settings()).toEqual(DEFAULT_TEMPLATE_SETTINGS);
    vault.close();
  });

  test("setting the folder keeps the formats", async () => {
    const vault = await openVault();
    await vault.templates.setSettings({
      folder: "",
      dateFormat: "DD.MM.YYYY",
      timeFormat: "h:mm A",
    });
    await vault.templates.setFolder("Templates");
    expect(await vault.templates.settings()).toEqual({
      folder: "Templates",
      dateFormat: "DD.MM.YYYY",
      timeFormat: "h:mm A",
    });
    vault.close();
  });

  test("renders a template for a note, its fields filled in", async () => {
    const platform = createMemoryPlatform({
      "/v/Templates/Meeting.md": "# {{title}}\n{{date}} {{time}}\n",
    });
    const vault = await Vault.open("/v", platform);
    const at = new Date(2026, 11, 3, 9, 5);
    expect(
      await vault.templates.render("Templates/Meeting", "Notes/Plan.md", at),
    ).toBe("# Plan\n2026-12-03 09:05\n");
    expect(
      await vault.templates.render("Templates/Meeting.md", "Plan.md", at),
    ).toBe("# Plan\n2026-12-03 09:05\n");
    await expect(
      vault.templates.render("Missing", "Plan.md", at),
    ).rejects.toThrow();
    vault.close();
  });
});

describe("formatDate", () => {
  const MORNING = new Date(2026, 11, 3, 9, 5, 7);
  const EVENING = new Date(2026, 11, 3, 0, 30);
  test.each([
    ["HH:mm", MORNING, "09:05"],
    ["H:m:s", MORNING, "9:5:7"],
    ["HH:mm:ss", MORNING, "09:05:07"],
    ["h:mm A", EVENING, "12:30 AM"],
    ["hh:mm a", new Date(2026, 11, 3, 13, 0), "01:00 pm"],
    ["YYYY-MM-DD HH:mm", MORNING, "2026-12-03 09:05"],
    ["[at] HH", MORNING, "at 09"],
  ])("%p is %p", (format, date, expected) => {
    expect(formatDate(format, date)).toBe(expected);
  });
});
