import type { FolderEntry, WindowsPort } from "./windowsPort";

/** One thing shown inside a group's popup. */
export interface Item {
  /** Name shown under the icon; shortcuts lose their `.lnk`/`.url` ending. */
  name: string;
  /** Full path of the file or folder in the group folder. */
  path: string;
  /** A "folder" item gets a folder look and opens in Explorer. */
  kind: "folder" | "shortcut" | "file";
  /** A shortcut whose target no longer exists: still shown, but marked. */
  broken: boolean;
}

export type GroupContents =
  | { status: "ok"; items: Item[] }
  /** The group folder exists but has nothing to show. */
  | { status: "empty" }
  /** The group folder was deleted, moved, or replaced by a file. */
  | { status: "missing"; groupFolder: string }
  /** The group folder is there, but Windows refused to read it (e.g. access denied). */
  | { status: "unreadable"; groupFolder: string };

/**
 * Reads a group folder into the items its popup shows: exactly what is in the
 * folder, subfolders first and then everything else by name.
 */
export async function readGroup(port: WindowsPort, groupFolder: string): Promise<GroupContents> {
  const listing = await port.listFolder(groupFolder);
  if (!listing.ok) {
    if (listing.reason === "unreadable") return { status: "unreadable", groupFolder };
    return { status: "missing", groupFolder };
  }

  const shown = listing.entries.filter((entry) => !entry.hidden && !entry.system);
  if (shown.length === 0) return { status: "empty" };

  const items = await Promise.all(shown.map((entry) => toItem(port, entry)));
  return { status: "ok", items: items.sort(byFolderFirstThenName) };
}

const SHORTCUT_ENDING = /\.(lnk|url)$/i;
const LNK_ENDING = /\.lnk$/i;

async function toItem(port: WindowsPort, entry: FolderEntry): Promise<Item> {
  if (entry.kind === "folder") {
    return { name: entry.name, path: entry.path, kind: "folder", broken: false };
  }
  const shortcutEnding = SHORTCUT_ENDING.exec(entry.name);
  if (!shortcutEnding) {
    return { name: entry.name, path: entry.path, kind: "file", broken: false };
  }
  return {
    name: entry.name.slice(0, shortcutEnding.index),
    path: entry.path,
    kind: "shortcut",
    broken: await isBrokenShortcut(port, entry),
  };
}

// Only `.lnk` shortcuts point at a file on disk; a `.url` points at a web address
// that cannot be checked without going online, so it is never marked broken.
async function isBrokenShortcut(port: WindowsPort, entry: FolderEntry): Promise<boolean> {
  if (!LNK_ENDING.test(entry.name)) return false;
  const shortcut = await port.resolveShortcut(entry.path);
  return shortcut === null || !shortcut.targetExists;
}

// Sorts like Explorer does by name: ignoring case and with "2" before "10".
// No fixed locale, so names sort the way the user's own language expects.
const nameOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function byFolderFirstThenName(a: Item, b: Item): number {
  const aIsFolder = a.kind === "folder";
  const bIsFolder = b.kind === "folder";
  if (aIsFolder !== bIsFolder) return aIsFolder ? -1 : 1;
  return nameOrder.compare(a.name, b.name);
}
