// Thin Rust shell (ADR 0001): only what needs the OS lives here.
// For now it just opens the window; all text comes from the TypeScript strings file.

pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running DeskUnfold");
}
