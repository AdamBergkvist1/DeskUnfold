import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { strings } from "./strings";
import { renderEmptyWindow } from "./ui/emptyWindow";

const root = document.getElementById("app");
if (root) renderEmptyWindow(root);

// The native title bar is set here so it, too, comes from the strings file.
// Skipped when the UI runs in a plain browser (e.g. `npm run dev` on a Mac).
if (isTauri()) void getCurrentWindow().setTitle(strings.appName);
