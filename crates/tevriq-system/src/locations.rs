//! Discovers well-known folders from the environment.

use std::path::Path;

use tevriq_core::assess::KnownLocations;

fn env(name: &str) -> Option<String> {
    std::env::var(name).ok().filter(|v| !v.trim().is_empty())
}

/// Builds [`KnownLocations`] for the current machine.
///
/// User-writable folders include every user profile (not only the current
/// one), the shared Public folder, `ProgramData`, and the Windows Temp folder:
/// all writable by a standard user without elevation.
pub fn known_locations() -> KnownLocations {
    let windows_dir = env("WINDIR").or_else(|| env("SystemRoot"));

    let mut program_files: Vec<String> = ["ProgramFiles", "ProgramFiles(x86)", "ProgramW6432"]
        .iter()
        .filter_map(|v| env(v))
        .collect();
    program_files.sort();
    program_files.dedup();

    let mut user_writable = Vec::new();
    if let Some(profile) = env("USERPROFILE") {
        match Path::new(&profile).parent() {
            // C:\Users — covers every local profile, including Public.
            Some(users_root) => user_writable.push(users_root.display().to_string()),
            None => user_writable.push(profile),
        }
    }
    user_writable.extend(
        ["TEMP", "TMP", "ProgramData", "PUBLIC"]
            .iter()
            .filter_map(|v| env(v)),
    );
    if let Some(win) = &windows_dir {
        user_writable.push(format!(r"{win}\Temp"));
    }
    user_writable.sort();
    user_writable.dedup();

    KnownLocations {
        windows_dir,
        program_files,
        user_writable,
    }
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use tevriq_core::system::LocationKind;

    #[test]
    fn discovers_standard_folders() {
        let l = known_locations();
        assert!(l.windows_dir.is_some());
        assert_ne!(l.program_files, [] as [std::string::String; 0]);
        assert_ne!(l.user_writable, [] as [std::string::String; 0]);
    }

    #[test]
    fn classifies_real_paths() {
        let l = known_locations();
        let win = l.windows_dir.clone().unwrap();
        assert_eq!(
            l.classify(&format!(r"{win}\System32\svchost.exe")),
            LocationKind::System
        );
        let temp = std::env::temp_dir().join("x.exe");
        assert_eq!(
            l.classify(&temp.display().to_string()),
            LocationKind::UserWritable
        );
    }
}
