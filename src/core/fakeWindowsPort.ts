// In-memory stand-in for the real Windows port, used by core tests and by UI
// development off Windows. Proven to behave like the real port by the shared
// contract suite (windowsPort.contract.ts).
import type { FileAttributes, WindowsPort } from "./windowsPort";

type Attributes = Partial<FileAttributes>;

/** Adding a file or folder also creates any missing parent folders. */
export interface FakeWindowsPort {
  port: WindowsPort;
  addFolder(path: string, attributes?: Attributes): void;
  addFile(path: string, attributes?: Attributes): void;
  /** Adds a `.lnk` shortcut pointing at `target`, which need not exist. */
  addShortcut(path: string, target: string, attributes?: Attributes): void;
  /** Removes a file, or a folder with everything in it. */
  remove(path: string): void;
  /** Makes a folder impossible to list, as an access-denied folder is. */
  denyAccess(path: string): void;
}

interface FakeNode {
  path: string;
  kind: "folder" | "file";
  hidden: boolean;
  system: boolean;
  /** Set when the folder cannot be listed, e.g. access denied. */
  denied?: boolean;
  /** Set when the file is a `.lnk` shortcut. */
  shortcutTarget?: string;
}

const parentOf = (path: string) => path.slice(0, path.lastIndexOf("\\"));
const nameOf = (path: string) => path.slice(path.lastIndexOf("\\") + 1);
// Windows paths are case-insensitive, so nodes are keyed by their lower-cased path.
const keyOf = (path: string) => path.toLowerCase();

export function createFakeWindowsPort(): FakeWindowsPort {
  const nodes = new Map<string, FakeNode>();

  function add(
    path: string,
    kind: FakeNode["kind"],
    attributes: Attributes = {},
    shortcutTarget?: string,
  ) {
    for (let parent = parentOf(path); parent.includes("\\"); parent = parentOf(parent)) {
      if (nodes.has(keyOf(parent))) break;
      nodes.set(keyOf(parent), { path: parent, kind: "folder", hidden: false, system: false });
    }
    nodes.set(keyOf(path), {
      path,
      kind,
      hidden: attributes.hidden ?? false,
      system: attributes.system ?? false,
      shortcutTarget,
    });
  }

  function remove(path: string) {
    const key = keyOf(path);
    for (const other of [...nodes.keys()]) {
      if (other === key || other.startsWith(`${key}\\`)) nodes.delete(other);
    }
  }

  const port: WindowsPort = {
    async listFolder(path) {
      const folder = nodes.get(keyOf(path));
      if (!folder) return { ok: false, reason: "not-found" };
      if (folder.kind !== "folder") return { ok: false, reason: "not-a-folder" };
      if (folder.denied) return { ok: false, reason: "unreadable" };

      const entries = [...nodes.values()]
        .filter((node) => keyOf(parentOf(node.path)) === keyOf(path))
        .map((node) => ({
          name: nameOf(node.path),
          path: node.path,
          kind: node.kind,
          hidden: node.hidden,
          system: node.system,
        }));
      return { ok: true, entries };
    },

    async resolveShortcut(path) {
      const target = nodes.get(keyOf(path))?.shortcutTarget;
      if (target === undefined) return null;
      return { target, targetExists: nodes.has(keyOf(target)) };
    },
  };

  return {
    port,
    addFolder: (path, attributes) => add(path, "folder", attributes),
    addFile: (path, attributes) => add(path, "file", attributes),
    addShortcut: (path, target, attributes) => add(path, "file", attributes, target),
    remove,
    denyAccess(path) {
      const node = nodes.get(keyOf(path));
      if (node) node.denied = true;
    },
  };
}
