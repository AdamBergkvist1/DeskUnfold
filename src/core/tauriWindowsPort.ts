// The real Windows port as the UI reaches it: each operation is a Tauri command
// backed by the `deskunfold-port` Rust crate, which returns the same shapes as
// this interface. Proven by the contract suite (realWindowsPort.contract.test.ts).
import { invoke } from "@tauri-apps/api/core";
import type { WindowsPort } from "./windowsPort";

export const tauriWindowsPort: WindowsPort = {
  listFolder: (path) => invoke("list_folder", { path }),
  resolveShortcut: (path) => invoke("resolve_shortcut", { path }),
};
