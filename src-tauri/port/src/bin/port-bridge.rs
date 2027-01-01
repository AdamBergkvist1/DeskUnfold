//! Test bridge: runs one port operation and prints its result as JSON, so the
//! shared contract suite (Vitest) can drive the real port. Not shipped.
//!
//! Usage: port-bridge list-folder <path> | port-bridge resolve-shortcut <path>

use std::process::ExitCode;

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let json = match args.as_slice() {
        [operation, path] if operation == "list-folder" => {
            serde_json::to_string(&deskunfold_port::list_folder(path))
        }
        [operation, path] if operation == "resolve-shortcut" => {
            serde_json::to_string(&deskunfold_port::resolve_shortcut(path))
        }
        _ => {
            eprintln!("usage: port-bridge (list-folder | resolve-shortcut) <path>");
            return ExitCode::FAILURE;
        }
    };
    println!("{}", json.expect("port results always serialize"));
    ExitCode::SUCCESS
}
