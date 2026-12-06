// The Windows port: the single interface through which the core touches the OS
// (ADR 0001). The real port is Rust behind Tauri commands; the fake port is
// in-memory TypeScript. Both must pass the shared contract suite.
//
// Operations are added here as the tickets that need them arrive.

/** One thing found directly inside a folder on disk. */
export interface FolderEntry {
  /** File or folder name, including any extension, e.g. "Steam.lnk". */
  name: string;
  /** Full path, usable in later port calls. */
  path: string;
  kind: "folder" | "file";
  hidden: boolean;
  system: boolean;
}

/** Windows file attributes that decide whether something is shown at all. */
export type FileAttributes = Pick<FolderEntry, "hidden" | "system">;

export type ListFolderResult =
  | { ok: true; entries: FolderEntry[] }
  | { ok: false; reason: ListFolderFailure };

/**
 * Why a folder could not be listed. The real port never throws: OS errors
 * become one of these reasons. "unreadable" covers everything else Windows
 * refuses, such as access denied or a disk error.
 */
export type ListFolderFailure = "not-found" | "not-a-folder" | "unreadable";

export interface ResolvedShortcut {
  /** Where the shortcut points. */
  target: string;
  /** False when the target has been deleted or moved. */
  targetExists: boolean;
}

export interface WindowsPort {
  /** Lists what is directly inside a folder (not recursive), in no particular order. */
  listFolder(path: string): Promise<ListFolderResult>;
  /** Reads a `.lnk` shortcut. Null when the file is missing or is not a readable shortcut. */
  resolveShortcut(path: string): Promise<ResolvedShortcut | null>;
}
