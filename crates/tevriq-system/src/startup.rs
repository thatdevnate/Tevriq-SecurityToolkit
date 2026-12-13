//! Auto-start ("persistence") locations: registry Run keys, Winlogon,
//! startup folders, auto-start services, and scheduled tasks.
//!
//! Collection is strictly read-only. Locations the current user cannot read
//! are skipped and logged rather than failing the whole inventory.

use std::collections::{HashMap, HashSet};
use std::path::Path;

use rayon::prelude::*;
use tevriq_core::assess::{KnownLocations, assess_startup, executable_from_command};
use tevriq_core::system::{LocationKind, SignatureInfo, StartupItem, StartupScope, StartupSource};
use tevriq_core::{Confidence, Evidence, Verdict};

use crate::signature::SignatureCache;

/// An auto-start entry before resolution and assessment.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RawStartupEntry {
    pub name: String,
    pub command: String,
    /// Overrides command-line parsing, e.g. the `ServiceDll` of a service
    /// hosted in `svchost.exe`, which is the code that actually runs.
    pub executable: Option<String>,
    pub source: StartupSource,
    pub scope: StartupScope,
    pub enabled: Option<bool>,
    /// Extra red flags found during collection (e.g. altered Winlogon shell).
    pub flags: Vec<Evidence>,
}

/// Interprets a `StartupApproved` value written by Task Manager / Settings.
/// The first byte is even when enabled and odd when disabled.
pub fn startup_approved_enabled(data: &[u8]) -> Option<bool> {
    data.first().map(|b| b % 2 == 0)
}

/// Expands `%VARIABLE%` references using `lookup`. Unknown variables are
/// left as-is, matching Windows behavior.
pub fn expand_env(input: &str, lookup: impl Fn(&str) -> Option<String>) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(start) = rest.find('%') {
        out.push_str(&rest[..start]);
        let after = &rest[start + 1..];
        if let Some(end) = after.find('%') {
            let name = &after[..end];
            if let Some(value) = (!name.is_empty()).then(|| lookup(name)).flatten() {
                out.push_str(&value);
            } else {
                out.push('%');
                out.push_str(name);
                out.push('%');
            }
            rest = &after[end + 1..];
        } else {
            out.push_str(&rest[start..]);
            rest = "";
        }
    }
    out.push_str(rest);
    out
}

/// Checks the Winlogon `Shell` and `Userinit` values, which malware replaces
/// to run at every logon.
pub fn winlogon_flags(value_name: &str, data: &str) -> Vec<Evidence> {
    let normalized = data.trim().trim_end_matches(',').to_lowercase();
    let expected_ok = match value_name.to_lowercase().as_str() {
        "shell" => normalized == "explorer.exe" || normalized.ends_with(r"\explorer.exe"),
        "userinit" => normalized.ends_with(r"\userinit.exe") || normalized == "userinit.exe",
        _ => true,
    };
    if expected_ok {
        Vec::new()
    } else {
        vec![Evidence::new(
            "Modified Winlogon value",
            format!(
                "The Winlogon \"{value_name}\" value is not the Windows default. Replacing or \
                 appending to it makes a program run at every sign-in."
            ),
        )]
    }
}

/// Directories Windows searches for a program given without a folder, in
/// order: System32, the Windows folder, then each `PATH` entry.
pub fn search_path(locations: &KnownLocations, path_var: Option<&str>) -> Vec<String> {
    let mut dirs = Vec::new();
    if let Some(win) = &locations.windows_dir {
        let win = win.trim_end_matches('\\');
        dirs.push(format!(r"{win}\System32"));
        dirs.push(win.to_string());
    }
    dirs.extend(
        path_var
            .unwrap_or_default()
            .split(';')
            .map(|d| d.trim().trim_matches('"').trim_end_matches('\\'))
            .filter(|d| !d.is_empty())
            .map(str::to_string),
    );
    dirs
}

/// Resolves a bare program name such as `explorer.exe` or `sc` to a full
/// path the way Windows does, so it can be located and verified. Returns
/// `None` if `name` already contains a folder or is not found.
pub fn resolve_bare_executable(
    name: &str,
    dirs: &[String],
    exists: impl Fn(&str) -> bool,
) -> Option<String> {
    let name = name.trim().trim_matches('"');
    if name.is_empty() || name.contains(['\\', '/', ':']) {
        return None;
    }
    let has_extension = Path::new(name).extension().is_some();
    dirs.iter().find_map(|dir| {
        let candidate = format!(r"{dir}\{name}");
        if exists(&candidate) {
            return Some(candidate);
        }
        let with_exe = format!("{candidate}.exe");
        (!has_extension && exists(&with_exe)).then_some(with_exe)
    })
}

fn stable_id(source: &StartupSource, name: &str) -> String {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    source.hash(&mut h);
    name.hash(&mut h);
    format!("{:016x}", h.finish())
}

/// Resolves executables, verifies signatures in parallel, and assesses
/// every entry.
pub fn assess_entries(
    raw: Vec<RawStartupEntry>,
    signatures: &SignatureCache,
    locations: &KnownLocations,
) -> Vec<StartupItem> {
    let env_lookup = |name: &str| std::env::var(name).ok();
    let search_dirs = search_path(locations, std::env::var("PATH").ok().as_deref());
    let resolved: Vec<(RawStartupEntry, Option<String>)> = raw
        .into_iter()
        .map(|entry| {
            let exe = entry
                .executable
                .as_deref()
                .map(|e| expand_env(e, env_lookup))
                .or_else(|| {
                    let expanded = expand_env(&entry.command, env_lookup);
                    executable_from_command(&expanded, |p| Path::new(p).is_file())
                })
                .map(|e| locations.resolve_image_path(&e))
                .map(|e| {
                    resolve_bare_executable(&e, &search_dirs, |p| Path::new(p).is_file())
                        .unwrap_or(e)
                });
            (entry, exe)
        })
        .collect();

    let unique: HashSet<&str> = resolved.iter().filter_map(|(_, e)| e.as_deref()).collect();
    let verified: HashMap<&str, (bool, SignatureInfo)> = unique
        .into_par_iter()
        .map(|exe| {
            let path = Path::new(exe);
            let exists = path.is_file();
            let sig = if exists {
                signatures.verify(path)
            } else {
                SignatureInfo::unavailable()
            };
            (exe, (exists, sig))
        })
        .collect();

    let mut items: Vec<StartupItem> = resolved
        .iter()
        .map(|(entry, exe)| {
            let (file_exists, signature) = exe
                .as_deref()
                .and_then(|e| verified.get(e).cloned())
                .unwrap_or((false, SignatureInfo::unavailable()));
            let location = exe
                .as_deref()
                .map_or(LocationKind::Unknown, |e| locations.classify(e));
            let mut assessment =
                assess_startup(&signature, location, file_exists, &entry.command, locations);
            if !entry.flags.is_empty() {
                assessment.verdict = assessment.verdict.max(Verdict::Suspicious);
                assessment.confidence = Confidence::Medium;
                assessment.reasons.extend(entry.flags.iter().cloned());
            }
            StartupItem {
                id: stable_id(&entry.source, &entry.name),
                name: entry.name.clone(),
                command: entry.command.clone(),
                executable: exe.clone(),
                file_exists,
                source: entry.source.clone(),
                scope: entry.scope,
                enabled: entry.enabled,
                location,
                signature,
                assessment,
            }
        })
        .collect();
    items.sort_by_key(|a| a.name.to_lowercase());
    items
}

#[cfg(windows)]
pub use imp::collect;

#[cfg(not(windows))]
pub fn collect() -> Vec<RawStartupEntry> {
    Vec::new()
}

#[cfg(windows)]
mod imp {
    use std::mem::ManuallyDrop;
    use std::path::{Path, PathBuf};

    use tevriq_core::system::{StartupScope, StartupSource};
    use windows::Win32::Foundation::VARIANT_FALSE;
    use windows::Win32::System::Com::{
        CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED, CoCreateInstance, CoInitializeEx,
        CoUninitialize, IPersistFile, STGM_READ,
    };
    use windows::Win32::System::TaskScheduler::{
        IExecAction, ITaskFolder, ITaskService, TASK_ACTION_EXEC, TASK_ACTION_TYPE,
        TASK_ENUM_HIDDEN, TaskScheduler,
    };
    use windows::Win32::System::Variant::{VARIANT, VARIANT_0, VARIANT_0_0, VARIANT_0_0_0, VT_I4};
    use windows::Win32::UI::Shell::{IShellLinkW, ShellLink};
    use windows::core::{BSTR, HSTRING, Interface};
    use winreg::RegKey;
    use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ};

    use super::{RawStartupEntry, startup_approved_enabled, winlogon_flags};

    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const RUN_ONCE: &str = r"Software\Microsoft\Windows\CurrentVersion\RunOnce";
    const RUN_WOW: &str = r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run";
    const RUN_ONCE_WOW: &str = r"Software\WOW6432Node\Microsoft\Windows\CurrentVersion\RunOnce";
    const POLICY_RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Policies\Explorer\Run";
    const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved";
    const WINLOGON: &str = r"Software\Microsoft\Windows NT\CurrentVersion\Winlogon";
    const SERVICES: &str = r"SYSTEM\CurrentControlSet\Services";

    /// Collects every supported auto-start location. Never fails as a whole.
    pub fn collect() -> Vec<RawStartupEntry> {
        let mut out = Vec::new();
        registry_run_keys(&mut out);
        winlogon(&mut out);
        startup_folders(&mut out);
        services(&mut out);
        match scheduled_tasks() {
            Ok(mut tasks) => out.append(&mut tasks),
            Err(e) => tracing::warn!(error = %e, "could not enumerate scheduled tasks"),
        }
        out
    }

    fn hive_name(hkcu: bool) -> &'static str {
        if hkcu { "HKCU" } else { "HKLM" }
    }

    fn approved_state(hive: &RegKey, subkey: &str, name: &str) -> Option<bool> {
        let key = hive
            .open_subkey_with_flags(format!(r"{APPROVED}\{subkey}"), KEY_READ)
            .ok()?;
        let value = key.get_raw_value(name).ok()?;
        startup_approved_enabled(&value.bytes)
    }

    fn registry_run_keys(out: &mut Vec<RawStartupEntry>) {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let targets: [(&RegKey, bool, &str, Option<&str>); 9] = [
            (&hkcu, true, RUN, Some("Run")),
            (&hkcu, true, RUN_ONCE, None),
            (&hkcu, true, POLICY_RUN, None),
            (&hklm, false, RUN, Some("Run")),
            (&hklm, false, RUN_ONCE, None),
            (&hklm, false, RUN_WOW, Some("Run32")),
            (&hklm, false, RUN_ONCE_WOW, None),
            (&hklm, false, POLICY_RUN, None),
            (&hkcu, true, RUN_WOW, Some("Run32")),
        ];
        for (hive, is_hkcu, path, approved) in targets {
            let Ok(key) = hive.open_subkey_with_flags(path, KEY_READ) else {
                continue;
            };
            for (name, _) in key.enum_values().filter_map(Result::ok) {
                let Ok(command) = key.get_value::<String, _>(&name) else {
                    continue;
                };
                if command.trim().is_empty() {
                    continue;
                }
                let enabled = approved.map(|sub| approved_state(hive, sub, &name).unwrap_or(true));
                out.push(RawStartupEntry {
                    name: name.clone(),
                    command,
                    executable: None,
                    source: StartupSource::Registry {
                        key: format!(r"{}\{path}", hive_name(is_hkcu)),
                        value: name,
                    },
                    scope: if is_hkcu {
                        StartupScope::CurrentUser
                    } else {
                        StartupScope::AllUsers
                    },
                    enabled,
                    flags: Vec::new(),
                });
            }
        }
    }

    fn winlogon(out: &mut Vec<RawStartupEntry>) {
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let Ok(key) = hklm.open_subkey_with_flags(WINLOGON, KEY_READ) else {
            return;
        };
        for value in ["Shell", "Userinit"] {
            let Ok(data) = key.get_value::<String, _>(value) else {
                continue;
            };
            // Userinit may list several comma-separated programs; check the first.
            let first = data
                .split(',')
                .next()
                .unwrap_or_default()
                .trim()
                .to_string();
            out.push(RawStartupEntry {
                name: format!("Winlogon {value}"),
                command: data.clone(),
                executable: (value == "Userinit").then_some(first),
                source: StartupSource::Registry {
                    key: format!(r"HKLM\{WINLOGON}"),
                    value: value.to_string(),
                },
                scope: StartupScope::AllUsers,
                enabled: None,
                flags: winlogon_flags(value, &data),
            });
        }
    }

    /// Initializes COM for the current thread and uninitializes on drop.
    struct ComGuard(bool);
    impl ComGuard {
        fn new() -> Self {
            // SAFETY: standard COM initialization; S_FALSE/RPC_E_CHANGED_MODE
            // mean COM is already usable on this thread.
            let hr = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };
            Self(hr.is_ok())
        }
    }
    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.0 {
                // SAFETY: balances the successful CoInitializeEx above.
                unsafe { CoUninitialize() };
            }
        }
    }

    /// Resolves a `.lnk` shortcut to its target path and arguments.
    fn resolve_shortcut(path: &Path) -> Option<(String, String)> {
        // SAFETY: COM is initialized by the caller; buffers are sized and
        // null-terminated by the API.
        unsafe {
            let link: IShellLinkW =
                CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).ok()?;
            let file: IPersistFile = link.cast().ok()?;
            file.Load(&HSTRING::from(path.as_os_str()), STGM_READ)
                .ok()?;
            let mut target = [0u16; 1024];
            link.GetPath(&mut target, std::ptr::null_mut(), 0).ok()?;
            let mut args = [0u16; 2048];
            let _ = link.GetArguments(&mut args);
            let to_string = |b: &[u16]| {
                let end = b.iter().position(|c| *c == 0).unwrap_or(b.len());
                String::from_utf16_lossy(&b[..end])
            };
            let target = to_string(&target);
            (!target.is_empty()).then(|| (target, to_string(&args)))
        }
    }

    fn startup_folders(out: &mut Vec<RawStartupEntry>) {
        let _com = ComGuard::new();
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let folders: Vec<(PathBuf, StartupScope, &RegKey)> = [
            std::env::var("APPDATA").ok().map(|p| {
                (
                    PathBuf::from(p).join(r"Microsoft\Windows\Start Menu\Programs\Startup"),
                    StartupScope::CurrentUser,
                    &hkcu,
                )
            }),
            std::env::var("ProgramData").ok().map(|p| {
                (
                    PathBuf::from(p).join(r"Microsoft\Windows\Start Menu\Programs\StartUp"),
                    StartupScope::AllUsers,
                    &hklm,
                )
            }),
        ]
        .into_iter()
        .flatten()
        .collect();

        for (dir, scope, hive) in folders {
            let Ok(entries) = std::fs::read_dir(&dir) else {
                continue;
            };
            for entry in entries.filter_map(Result::ok) {
                let path = entry.path();
                let file_name = entry.file_name().to_string_lossy().into_owned();
                if file_name.eq_ignore_ascii_case("desktop.ini") || !path.is_file() {
                    continue;
                }
                let is_link = path
                    .extension()
                    .is_some_and(|e| e.eq_ignore_ascii_case("lnk"));
                let (command, executable) = if is_link {
                    match resolve_shortcut(&path) {
                        Some((target, args)) if args.is_empty() => {
                            (format!("\"{target}\""), Some(target))
                        }
                        Some((target, args)) => (format!("\"{target}\" {args}"), Some(target)),
                        None => (path.display().to_string(), None),
                    }
                } else {
                    (
                        format!("\"{}\"", path.display()),
                        Some(path.display().to_string()),
                    )
                };
                let name = path
                    .file_stem()
                    .map_or(file_name.clone(), |s| s.to_string_lossy().into_owned());
                out.push(RawStartupEntry {
                    name,
                    command,
                    executable,
                    source: StartupSource::StartupFolder {
                        path: path.display().to_string(),
                    },
                    scope,
                    enabled: Some(
                        approved_state(hive, "StartupFolder", &file_name).unwrap_or(true),
                    ),
                    flags: Vec::new(),
                });
            }
        }
    }

    fn services(out: &mut Vec<RawStartupEntry>) {
        const AUTO_START: u32 = 2;
        const WIN32_SERVICE_MASK: u32 = 0x10 | 0x20;
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        let Ok(root) = hklm.open_subkey_with_flags(SERVICES, KEY_READ) else {
            return;
        };
        for name in root.enum_keys().filter_map(Result::ok) {
            let Ok(svc) = root.open_subkey_with_flags(&name, KEY_READ) else {
                continue;
            };
            let start: u32 = svc.get_value("Start").unwrap_or(u32::MAX);
            let kind: u32 = svc.get_value("Type").unwrap_or(0);
            if start != AUTO_START || kind & WIN32_SERVICE_MASK == 0 {
                continue;
            }
            let Ok(image) = svc.get_value::<String, _>("ImagePath") else {
                continue;
            };
            // For services hosted in svchost.exe, the code that actually runs
            // is the ServiceDll, so that is what we verify.
            let service_dll = image
                .to_lowercase()
                .contains("svchost.exe")
                .then(|| {
                    svc.open_subkey_with_flags("Parameters", KEY_READ)
                        .ok()
                        .and_then(|p| p.get_value::<String, _>("ServiceDll").ok())
                        .or_else(|| svc.get_value::<String, _>("ServiceDll").ok())
                })
                .flatten();
            let display: String = svc
                .get_value::<String, _>("DisplayName")
                .ok()
                .filter(|d| !d.starts_with('@'))
                .unwrap_or_else(|| name.clone());
            out.push(RawStartupEntry {
                name: display,
                command: image,
                executable: service_dll,
                source: StartupSource::Service { name: name.clone() },
                scope: StartupScope::AllUsers,
                enabled: Some(true),
                flags: Vec::new(),
            });
        }
    }

    fn bstr(value: &BSTR) -> String {
        String::from_utf16_lossy(value)
    }

    fn variant_i32(value: i32) -> VARIANT {
        VARIANT {
            Anonymous: VARIANT_0 {
                Anonymous: ManuallyDrop::new(VARIANT_0_0 {
                    vt: VT_I4,
                    wReserved1: 0,
                    wReserved2: 0,
                    wReserved3: 0,
                    Anonymous: VARIANT_0_0_0 { lVal: value },
                }),
            },
        }
    }

    fn scheduled_tasks() -> windows::core::Result<Vec<RawStartupEntry>> {
        let _com = ComGuard::new();
        // SAFETY: COM is initialized; all interfaces are reference counted
        // and released when dropped.
        unsafe {
            let service: ITaskService =
                CoCreateInstance(&TaskScheduler, None, CLSCTX_INPROC_SERVER)?;
            let empty = VARIANT::default();
            service.Connect(&empty, &empty, &empty, &empty)?;
            let root = service.GetFolder(&BSTR::from(r"\"))?;
            let mut out = Vec::new();
            walk_folder(&root, &mut out, 0);
            Ok(out)
        }
    }

    /// Recursively enumerates tasks. Folders the user cannot read are skipped.
    unsafe fn walk_folder(folder: &ITaskFolder, out: &mut Vec<RawStartupEntry>, depth: u32) {
        if depth > 16 {
            return;
        }
        // SAFETY: `folder` is a live COM interface; all returned interfaces
        // are owned and released on drop.
        unsafe {
            if let Ok(tasks) = folder.GetTasks(TASK_ENUM_HIDDEN.0) {
                let count = tasks.Count().unwrap_or(0);
                for i in 1..=count {
                    let Ok(task) = tasks.get_Item(&variant_i32(i)) else {
                        continue;
                    };
                    let path = task.Path().map(|p| bstr(&p)).unwrap_or_default();
                    let enabled = task.Enabled().map(|b| b != VARIANT_FALSE).ok();
                    let Ok(definition) = task.Definition() else {
                        continue;
                    };
                    let Ok(actions) = definition.Actions() else {
                        continue;
                    };
                    let mut action_count = 0i32;
                    if actions.Count(&raw mut action_count).is_err() {
                        continue;
                    }
                    for a in 1..=action_count {
                        let Ok(action) = actions.get_Item(a) else {
                            continue;
                        };
                        let mut kind = TASK_ACTION_TYPE::default();
                        if action.Type(&raw mut kind).is_err() || kind != TASK_ACTION_EXEC {
                            continue;
                        }
                        let Ok(exec) = action.cast::<IExecAction>() else {
                            continue;
                        };
                        let mut program = BSTR::new();
                        let mut args = BSTR::new();
                        let _ = exec.Path(&raw mut program);
                        let _ = exec.Arguments(&raw mut args);
                        let program = bstr(&program);
                        if program.trim().is_empty() {
                            continue;
                        }
                        let program_trimmed = program.trim().trim_matches('"').to_string();
                        let args = bstr(&args);
                        let command = if args.trim().is_empty() {
                            format!("\"{program_trimmed}\"")
                        } else {
                            format!("\"{program_trimmed}\" {args}")
                        };
                        let name = path.rsplit('\\').next().unwrap_or(&path).to_string();
                        out.push(RawStartupEntry {
                            name,
                            command,
                            executable: Some(program_trimmed),
                            source: StartupSource::ScheduledTask { path: path.clone() },
                            scope: StartupScope::AllUsers,
                            enabled,
                            flags: Vec::new(),
                        });
                    }
                }
            }
            if let Ok(subfolders) = folder.GetFolders(0) {
                let count = subfolders.Count().unwrap_or(0);
                for i in 1..=count {
                    if let Ok(sub) = subfolders.get_Item(&variant_i32(i)) {
                        walk_folder(&sub, out, depth + 1);
                    }
                }
            }
        }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn collects_entries_from_a_real_system() {
            let entries = collect();
            // Every Windows install has auto-start services and scheduled tasks.
            assert!(
                entries
                    .iter()
                    .any(|e| matches!(e.source, StartupSource::Service { .. }))
            );
            assert!(
                entries
                    .iter()
                    .any(|e| matches!(e.source, StartupSource::ScheduledTask { .. }))
            );
            assert!(entries.iter().any(|e| e.name == "Winlogon Shell"));
        }

        #[test]
        fn svchost_services_resolve_to_their_dll() {
            let entries = collect();
            let hosted = entries.iter().find(|e| {
                matches!(e.source, StartupSource::Service { .. })
                    && e.command.to_lowercase().contains("svchost.exe")
                    && e.executable.is_some()
            });
            let hosted = hosted.expect("at least one svchost-hosted auto-start service");
            assert!(
                hosted
                    .executable
                    .as_deref()
                    .unwrap()
                    .to_lowercase()
                    .ends_with(".dll")
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_startup_approved_bytes() {
        assert_eq!(startup_approved_enabled(&[0x02, 0, 0]), Some(true));
        assert_eq!(startup_approved_enabled(&[0x06]), Some(true));
        assert_eq!(startup_approved_enabled(&[0x03, 1, 2]), Some(false));
        assert_eq!(startup_approved_enabled(&[]), None);
    }

    #[test]
    fn expands_environment_variables() {
        let lookup = |n: &str| match n.to_uppercase().as_str() {
            "SYSTEMROOT" => Some(r"C:\Windows".to_string()),
            "APPDATA" => Some(r"C:\Users\a\AppData\Roaming".to_string()),
            _ => None,
        };
        assert_eq!(
            expand_env(r"%SystemRoot%\system32\svchost.exe -k x", lookup),
            r"C:\Windows\system32\svchost.exe -k x"
        );
        assert_eq!(
            expand_env(r"%APPDATA%\a %APPDATA%\b", lookup),
            r"C:\Users\a\AppData\Roaming\a C:\Users\a\AppData\Roaming\b"
        );
        assert_eq!(expand_env("%UNKNOWN%\\x", lookup), "%UNKNOWN%\\x");
        assert_eq!(expand_env("100% sure", lookup), "100% sure");
    }

    #[test]
    fn default_winlogon_values_pass() {
        assert_eq!(
            winlogon_flags("Shell", "explorer.exe"),
            [] as [tevriq_core::Evidence; 0]
        );
        assert_eq!(
            winlogon_flags("Userinit", r"C:\Windows\system32\userinit.exe,"),
            [] as [tevriq_core::Evidence; 0]
        );
    }

    #[test]
    fn tampered_winlogon_values_are_flagged() {
        assert_eq!(
            winlogon_flags("Shell", r"explorer.exe, C:\Users\a\AppData\x.exe").len(),
            1
        );
        assert_eq!(
            winlogon_flags("Userinit", r"C:\Windows\system32\userinit.exe, C:\evil.exe").len(),
            1
        );
    }

    #[test]
    fn resolves_bare_names_in_windows_search_order() {
        let locations = KnownLocations {
            windows_dir: Some(r"C:\Windows".into()),
            ..KnownLocations::default()
        };
        let dirs = search_path(&locations, Some(r"C:\Tools;;C:\Other\"));
        assert_eq!(
            dirs,
            [
                r"C:\Windows\System32",
                r"C:\Windows",
                r"C:\Tools",
                r"C:\Other"
            ]
        );

        let exists = |p: &str| {
            [
                r"C:\Windows\explorer.exe",
                r"C:\Windows\System32\sc.exe",
                r"C:\Tools\agent.exe",
            ]
            .contains(&p)
        };
        assert_eq!(
            resolve_bare_executable("explorer.exe", &dirs, exists).as_deref(),
            Some(r"C:\Windows\explorer.exe")
        );
        assert_eq!(
            resolve_bare_executable("sc", &dirs, exists).as_deref(),
            Some(r"C:\Windows\System32\sc.exe")
        );
        assert_eq!(
            resolve_bare_executable("agent.exe", &dirs, exists).as_deref(),
            Some(r"C:\Tools\agent.exe")
        );
        assert_eq!(resolve_bare_executable("missing.exe", &dirs, exists), None);
        assert_eq!(
            resolve_bare_executable(r"C:\x\explorer.exe", &dirs, exists),
            None
        );
    }

    #[test]
    fn ids_are_stable_and_distinct() {
        let a = StartupSource::Service { name: "A".into() };
        let b = StartupSource::Service { name: "B".into() };
        assert_eq!(stable_id(&a, "x"), stable_id(&a, "x"));
        assert_ne!(stable_id(&a, "x"), stable_id(&b, "x"));
    }

    #[test]
    fn red_flags_from_collection_raise_verdict() {
        let entry = RawStartupEntry {
            name: "Winlogon Shell".into(),
            command: "explorer.exe, evil.exe".into(),
            executable: Some(r"C:\nonexistent\explorer.exe".into()),
            source: StartupSource::Registry {
                key: "HKLM".into(),
                value: "Shell".into(),
            },
            scope: StartupScope::AllUsers,
            enabled: None,
            flags: winlogon_flags("Shell", "explorer.exe, evil.exe"),
        };
        let items = assess_entries(
            vec![entry],
            &SignatureCache::new(),
            &KnownLocations::default(),
        );
        assert_eq!(items[0].assessment.verdict, Verdict::Suspicious);
    }
}
