// The shared port contract: behavior every WindowsPort implementation must
// share, so that tests passing against the fake port mean something on
// Windows. Run it by calling `describeWindowsPortContract` from a test file
// with a way to build that implementation plus a fixture on its storage.
import { afterEach, describe, expect, it } from "vitest";
import type { FileAttributes, FolderEntry, WindowsPort } from "./windowsPort";

type Attributes = Partial<FileAttributes>;

/**
 * Arranges files on whatever storage the port reads: memory for the fake
 * port, a temporary folder on disk for the real one. Paths given to the
 * fixture are relative to `root`, using backslashes. Making a file or folder
 * creates any missing parent folders, as `mkdir -p` would.
 */
export interface PortFixture {
  /** Absolute path of an existing, empty folder the test may fill. */
  root: string;
  makeFolder(relativePath: string, attributes?: Attributes): Promise<void>;
  makeFile(relativePath: string, attributes?: Attributes): Promise<void>;
  /** Creates a `.lnk` shortcut pointing at an absolute path, which may not exist. */
  makeShortcut(relativePath: string, target: string): Promise<void>;
  remove(relativePath: string): Promise<void>;
  /** Makes an existing folder impossible to list, as an access-denied folder is. */
  denyAccess(relativePath: string): Promise<void>;
}

export interface PortUnderTest {
  port: WindowsPort;
  fixture: PortFixture;
  cleanup?: () => Promise<void>;
}

export function describeWindowsPortContract(
  implementationName: string,
  create: () => Promise<PortUnderTest>,
): void {
  describe(`Windows port contract: ${implementationName}`, () => {
    let cleanup: (() => Promise<void>) | undefined;

    async function setUp(): Promise<PortUnderTest> {
      const underTest = await create();
      cleanup = underTest.cleanup;
      return underTest;
    }

    afterEach(async () => {
      await cleanup?.();
      cleanup = undefined;
    });

    const at = (root: string, relativePath: string) => `${root}\\${relativePath}`;

    async function listEntries(port: WindowsPort, path: string): Promise<FolderEntry[]> {
      const result = await port.listFolder(path);
      if (!result.ok) throw new Error(`expected ${path} to list, got ${result.reason}`);
      return [...result.entries].sort((a, b) => (a.name < b.name ? -1 : 1));
    }

    describe("listFolder", () => {
      it("lists the files and folders directly inside a folder", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFolder("Games");
        await fixture.makeFile("Games\\notes.txt");
        await fixture.makeFolder("Games\\Mods");
        await fixture.makeFile("Games\\Mods\\inside-subfolder.txt");

        const entries = await listEntries(port, at(fixture.root, "Games"));

        expect(entries).toEqual([
          {
            name: "Mods",
            path: at(fixture.root, "Games\\Mods"),
            kind: "folder",
            hidden: false,
            system: false,
          },
          {
            name: "notes.txt",
            path: at(fixture.root, "Games\\notes.txt"),
            kind: "file",
            hidden: false,
            system: false,
          },
        ]);
      });

      it("reports hidden and system attributes", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFolder("Games");
        await fixture.makeFile("Games\\desktop.ini", { hidden: true, system: true });
        await fixture.makeFolder("Games\\.cache", { hidden: true });

        const entries = await listEntries(port, at(fixture.root, "Games"));

        expect(entries.map(({ name, hidden, system }) => ({ name, hidden, system }))).toEqual([
          { name: ".cache", hidden: true, system: false },
          { name: "desktop.ini", hidden: true, system: true },
        ]);
      });

      it("lists an empty folder as no entries", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFolder("Empty");

        expect(await port.listFolder(at(fixture.root, "Empty"))).toEqual({ ok: true, entries: [] });
      });

      it("reports a folder that does not exist", async () => {
        const { port, fixture } = await setUp();

        expect(await port.listFolder(at(fixture.root, "Nowhere"))).toEqual({
          ok: false,
          reason: "not-found",
        });
      });

      it("reports a folder that was removed", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFolder("Games");
        await fixture.makeFile("Games\\notes.txt");
        await fixture.remove("Games");

        expect(await port.listFolder(at(fixture.root, "Games"))).toEqual({
          ok: false,
          reason: "not-found",
        });
      });

      it("reports a path that is a file, not a folder", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFile("notes.txt");

        expect(await port.listFolder(at(fixture.root, "notes.txt"))).toEqual({
          ok: false,
          reason: "not-a-folder",
        });
      });

      it("reports a folder it is not allowed to read, without throwing", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFolder("Locked");
        await fixture.makeFile("Locked\\notes.txt");
        await fixture.denyAccess("Locked");

        expect(await port.listFolder(at(fixture.root, "Locked"))).toEqual({
          ok: false,
          reason: "unreadable",
        });
      });

      it("keeps names with non-English letters intact", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFolder("Övrigt");
        await fixture.makeFile("Övrigt\\Spel på svenska – åäö.txt");

        const entries = await listEntries(port, at(fixture.root, "Övrigt"));

        expect(entries.map(({ name, path }) => ({ name, path }))).toEqual([
          {
            name: "Spel på svenska – åäö.txt",
            path: at(fixture.root, "Övrigt\\Spel på svenska – åäö.txt"),
          },
        ]);
      });

      it("matches folder paths case-insensitively, as Windows does", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFolder("Games");
        await fixture.makeFile("Games\\notes.txt");

        const entries = await listEntries(port, at(fixture.root, "GAMES"));

        expect(entries.map((entry) => entry.name)).toEqual(["notes.txt"]);
      });
    });

    describe("resolveShortcut", () => {
      it("reads where a shortcut points and that the target exists", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFile("Programs\\game.exe");
        await fixture.makeShortcut("Game.lnk", at(fixture.root, "Programs\\game.exe"));

        expect(await port.resolveShortcut(at(fixture.root, "Game.lnk"))).toEqual({
          target: at(fixture.root, "Programs\\game.exe"),
          targetExists: true,
        });
      });

      it("treats a folder as an existing target", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFolder("Music");
        await fixture.makeShortcut("Music.lnk", at(fixture.root, "Music"));

        const shortcut = await port.resolveShortcut(at(fixture.root, "Music.lnk"));

        expect(shortcut?.targetExists).toBe(true);
      });

      it("reports a target that no longer exists", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFile("Programs\\game.exe");
        await fixture.makeShortcut("Game.lnk", at(fixture.root, "Programs\\game.exe"));
        await fixture.remove("Programs\\game.exe");

        expect(await port.resolveShortcut(at(fixture.root, "Game.lnk"))).toEqual({
          target: at(fixture.root, "Programs\\game.exe"),
          targetExists: false,
        });
      });

      it("gives nothing for a shortcut file that does not exist", async () => {
        const { port, fixture } = await setUp();

        expect(await port.resolveShortcut(at(fixture.root, "Gone.lnk"))).toBeNull();
      });

      it("gives nothing for a file that is not a shortcut", async () => {
        const { port, fixture } = await setUp();
        await fixture.makeFile("notes.lnk");

        expect(await port.resolveShortcut(at(fixture.root, "notes.lnk"))).toBeNull();
      });
    });
  });
}
