import { beforeEach, describe, expect, it } from "vitest";
import { createFakeWindowsPort, type FakeWindowsPort } from "./fakeWindowsPort";
import { readGroup, type GroupContents } from "./groups";

const games = "C:\\Users\\test\\Desktop\\Games";
const inGames = (name: string) => `${games}\\${name}`;

let fake: FakeWindowsPort;

beforeEach(() => {
  fake = createFakeWindowsPort();
  fake.addFolder(games);
});

const namesOf = (contents: GroupContents) =>
  contents.status === "ok" ? contents.items.map((item) => item.name) : [];

describe("reading a group", () => {
  it("shows exactly what is in the group folder as items", async () => {
    fake.addFile(inGames("notes.txt"));
    fake.addFile(inGames("readme.md"));

    const contents = await readGroup(fake.port, games);

    expect(contents).toEqual({
      status: "ok",
      items: [
        { name: "notes.txt", path: inGames("notes.txt"), kind: "file", broken: false },
        { name: "readme.md", path: inGames("readme.md"), kind: "file", broken: false },
      ],
    });
  });

  it("shows subfolders as folder items", async () => {
    fake.addFolder(inGames("Mods"));

    const contents = await readGroup(fake.port, games);

    expect(contents).toEqual({
      status: "ok",
      items: [{ name: "Mods", path: inGames("Mods"), kind: "folder", broken: false }],
    });
  });

  it("lists subfolders first, then everything else alphabetically", async () => {
    fake.addFile(inGames("zork.txt"));
    fake.addFolder(inGames("Saves"));
    fake.addFile(inGames("Antichamber.txt"));
    fake.addFolder(inGames("mods"));
    fake.addFile(inGames("braid.txt"));

    const contents = await readGroup(fake.port, games);

    expect(namesOf(contents)).toEqual([
      "mods",
      "Saves",
      "Antichamber.txt",
      "braid.txt",
      "zork.txt",
    ]);
  });

  it("drops the .lnk and .url endings from shortcut names", async () => {
    fake.addFile(inGames("steam.exe"));
    fake.addShortcut(inGames("Steam.lnk"), inGames("steam.exe"));
    fake.addFile(inGames("Itch.URL"));

    const contents = await readGroup(fake.port, games);

    expect(contents).toEqual({
      status: "ok",
      items: [
        { name: "Itch", path: inGames("Itch.URL"), kind: "shortcut", broken: false },
        { name: "Steam", path: inGames("Steam.lnk"), kind: "shortcut", broken: false },
        { name: "steam.exe", path: inGames("steam.exe"), kind: "file", broken: false },
      ],
    });
  });

  it("sorts shortcuts by the name shown, not the file name", async () => {
    fake.addShortcut(inGames("Celeste.lnk"), "C:\\Games\\celeste.exe");
    fake.addFile(inGames("Celeste-notes.txt"));
    fake.addFile("C:\\Games\\celeste.exe");

    const contents = await readGroup(fake.port, games);

    // "Celeste" before "Celeste-notes.txt"; by file name "Celeste-" would come before "Celeste.".
    expect(namesOf(contents)).toEqual(["Celeste", "Celeste-notes.txt"]);
  });

  it("still lists a shortcut whose target no longer exists, marked broken", async () => {
    fake.addFile("C:\\Games\\old.exe");
    fake.addShortcut(inGames("Old Game.lnk"), "C:\\Games\\old.exe");
    fake.remove("C:\\Games\\old.exe");

    const contents = await readGroup(fake.port, games);

    expect(contents).toEqual({
      status: "ok",
      items: [
        { name: "Old Game", path: inGames("Old Game.lnk"), kind: "shortcut", broken: true },
      ],
    });
  });

  it("marks a .lnk that cannot be read as a shortcut as broken", async () => {
    fake.addFile(inGames("Damaged.lnk"));

    const contents = await readGroup(fake.port, games);

    expect(contents.status === "ok" && contents.items[0]?.broken).toBe(true);
  });

  it("leaves out hidden and system files", async () => {
    fake.addFile(inGames("desktop.ini"), { hidden: true, system: true });
    fake.addFile(inGames("thumbs.db"), { hidden: true });
    fake.addFile(inGames("boot.dat"), { system: true });
    fake.addFolder(inGames(".secret"), { hidden: true });
    fake.addFile(inGames("visible.txt"));

    const contents = await readGroup(fake.port, games);

    expect(namesOf(contents)).toEqual(["visible.txt"]);
  });

  it("gives an empty state for an empty group folder", async () => {
    expect(await readGroup(fake.port, games)).toEqual({ status: "empty" });
  });

  it("gives an empty state when the group folder holds only hidden files", async () => {
    fake.addFile(inGames("desktop.ini"), { hidden: true, system: true });

    expect(await readGroup(fake.port, games)).toEqual({ status: "empty" });
  });

  it("reports a group folder that was deleted or moved", async () => {
    fake.addFile(inGames("notes.txt"));
    fake.remove(games);

    expect(await readGroup(fake.port, games)).toEqual({ status: "missing", groupFolder: games });
  });

  it("reports a group folder path that is now a file", async () => {
    const notAFolder = "C:\\Users\\test\\Desktop\\Music";
    fake.addFile(notAFolder);

    expect(await readGroup(fake.port, notAFolder)).toEqual({
      status: "missing",
      groupFolder: notAFolder,
    });
  });

  it("reports a group folder it is not allowed to read", async () => {
    fake.addFile(inGames("notes.txt"));
    fake.denyAccess(games);

    expect(await readGroup(fake.port, games)).toEqual({
      status: "unreadable",
      groupFolder: games,
    });
  });

  it("shows items added to and removed from the group folder on the next read", async () => {
    fake.addFile(inGames("old.txt"));
    await readGroup(fake.port, games);

    fake.remove(inGames("old.txt"));
    fake.addFile(inGames("new.txt"));

    expect(namesOf(await readGroup(fake.port, games))).toEqual(["new.txt"]);
  });
});
