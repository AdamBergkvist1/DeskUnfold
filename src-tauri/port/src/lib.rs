//! The real Windows port (ADR 0001): the OS work behind `src/core/windowsPort.ts`.
//! Results serialize to exactly the JSON shapes the TypeScript port interface
//! uses, and nothing here panics or throws on an OS error: every failure
//! becomes a result value. It only reads; it never moves, renames or deletes
//! anything (ADR 0002).

use serde::Serialize;
use std::fs;
use std::io;
use std::path::Path;

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum EntryKind {
    Folder,
    File,
}

/// One thing found directly inside a folder on disk.
#[derive(Debug, Serialize, PartialEq)]
pub struct FolderEntry {
    pub name: String,
    pub path: String,
    pub kind: EntryKind,
    pub hidden: bool,
    pub system: bool,
}

/// Why a folder could not be listed.
#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "kebab-case")]
pub enum ListFolderFailure {
    NotFound,
    NotAFolder,
    /// Anything else Windows refuses, such as access denied or a disk error.
    Unreadable,
}

/// `{ ok: true, entries }` or `{ ok: false, reason }`, as in the TypeScript port.
/// Fields are private so only `list_folder` can build one, always in one of those two shapes.
#[derive(Debug, Serialize, PartialEq)]
pub struct ListFolderResult {
    ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    entries: Option<Vec<FolderEntry>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    reason: Option<ListFolderFailure>,
}

#[derive(Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedShortcut {
    pub target: String,
    pub target_exists: bool,
}

/// Lists what is directly inside a folder (not recursive), in no particular order.
pub fn list_folder(path: &str) -> ListFolderResult {
    match read_entries(Path::new(path)) {
        Ok(entries) => ListFolderResult { ok: true, entries: Some(entries), reason: None },
        Err(reason) => ListFolderResult { ok: false, entries: None, reason: Some(reason) },
    }
}

fn read_entries(folder: &Path) -> Result<Vec<FolderEntry>, ListFolderFailure> {
    if !fs::metadata(folder).map_err(to_failure)?.is_dir() {
        return Err(ListFolderFailure::NotAFolder);
    }
    let mut entries = Vec::new();
    for entry in fs::read_dir(folder).map_err(to_failure)? {
        // An error on a single entry means the listing itself went wrong, so the
        // whole folder is unreadable (never "not found": the folder was there).
        let entry = entry.map_err(|_| ListFolderFailure::Unreadable)?;
        let attributes = Attributes::of(&entry).map_err(|_| ListFolderFailure::Unreadable)?;
        entries.push(FolderEntry {
            name: entry.file_name().to_string_lossy().into_owned(),
            path: entry.path().to_string_lossy().into_owned(),
            kind: if attributes.folder { EntryKind::Folder } else { EntryKind::File },
            hidden: attributes.hidden,
            system: attributes.system,
        });
    }
    Ok(entries)
}

fn to_failure(error: io::Error) -> ListFolderFailure {
    match error.kind() {
        io::ErrorKind::NotFound => ListFolderFailure::NotFound,
        _ => ListFolderFailure::Unreadable,
    }
}

struct Attributes {
    folder: bool,
    hidden: bool,
    system: bool,
}

impl Attributes {
    // Read from the directory listing itself, so no extra disk access per entry.
    // A folder that is a link (e.g. a junction) still counts as a folder.
    #[cfg(windows)]
    fn of(entry: &fs::DirEntry) -> io::Result<Self> {
        use std::os::windows::fs::MetadataExt;
        const HIDDEN: u32 = 0x2;
        const SYSTEM: u32 = 0x4;
        const DIRECTORY: u32 = 0x10;
        let bits = entry.metadata()?.file_attributes();
        Ok(Self {
            folder: bits & DIRECTORY != 0,
            hidden: bits & HIDDEN != 0,
            system: bits & SYSTEM != 0,
        })
    }

    // Off Windows there are no hidden or system attributes; this only exists so
    // the app still builds on a Mac (`tauri dev`).
    #[cfg(not(windows))]
    fn of(entry: &fs::DirEntry) -> io::Result<Self> {
        Ok(Self { folder: entry.path().is_dir(), hidden: false, system: false })
    }
}

/// Reads a `.lnk` shortcut. `None` when the file is missing or is not a
/// readable shortcut that points at a path.
pub fn resolve_shortcut(path: &str) -> Option<ResolvedShortcut> {
    let target = shortcut::target_of(path)?;
    let target_exists = Path::new(&target).exists();
    Some(ResolvedShortcut { target, target_exists })
}

#[cfg(windows)]
mod shortcut {
    use windows::core::{Interface, HSTRING};
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, IPersistFile, CLSCTX_INPROC_SERVER,
        COINIT_APARTMENTTHREADED, STGM_READ,
    };
    use windows::Win32::UI::Shell::{IShellLinkW, ShellLink};

    pub fn target_of(path: &str) -> Option<String> {
        // COM must be started on the calling thread. If it already is, in any
        // mode, the call still works and that start is not ours to undo.
        let started_here = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) }.is_ok();
        let target = read_target(path);
        if started_here {
            unsafe { CoUninitialize() };
        }
        target
    }

    fn read_target(path: &str) -> Option<String> {
        unsafe {
            let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).ok()?;
            link.cast::<IPersistFile>().ok()?.Load(&HSTRING::from(path), STGM_READ).ok()?;
            let mut buffer = [0u16; 32_768];
            // Flags 0: the target as a normal long path, without resolving
            // (searching for) a moved target.
            link.GetPath(&mut buffer, std::ptr::null_mut(), 0).ok()?;
            let length = buffer.iter().position(|&unit| unit == 0).unwrap_or(buffer.len());
            // A shortcut to something that is not a file, e.g. a Store app, has no path.
            (length > 0).then(|| String::from_utf16_lossy(&buffer[..length]))
        }
    }
}

#[cfg(not(windows))]
mod shortcut {
    pub fn target_of(_path: &str) -> Option<String> {
        None
    }
}
