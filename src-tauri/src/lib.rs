// Thin Rust shell (ADR 0001): only what needs the OS lives here.
// It opens the window and exposes the Windows port (the `deskunfold-port`
// crate) to the UI as Tauri commands; all text comes from the TypeScript strings file.

use deskunfold_port::{ListFolderResult, ResolvedShortcut};

// Async so disk and COM work runs off the main (window) thread.
#[tauri::command]
async fn list_folder(path: String) -> ListFolderResult {
    deskunfold_port::list_folder(&path)
}

#[tauri::command]
async fn resolve_shortcut(path: String) -> Option<ResolvedShortcut> {
    deskunfold_port::resolve_shortcut(&path)
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![list_folder, resolve_shortcut])
        .run(tauri::generate_context!())
        .expect("error while running DeskUnfold");
}
