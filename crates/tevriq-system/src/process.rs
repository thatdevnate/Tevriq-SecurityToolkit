//! Running process inventory.

use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::sync::Mutex;

use chrono::{DateTime, Utc};
use rayon::prelude::*;
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind, Users};
use tevriq_core::assess::{KnownLocations, assess_executable};
use tevriq_core::system::{Assessment, LocationKind, ProcessInfo, SignatureInfo};
use tevriq_core::{Confidence, Evidence, Verdict};

use crate::SystemError;
use crate::signature::SignatureCache;

/// Raw process data before signature verification and assessment.
#[derive(Debug, Clone)]
pub struct RawProcess {
    pub pid: u32,
    pub parent_pid: Option<u32>,
    pub name: String,
    pub exe: Option<PathBuf>,
    pub command_line: Option<String>,
    pub user: Option<String>,
    pub cpu_percent: f32,
    pub memory_kib: u32,
    pub started_at: Option<DateTime<Utc>>,
    /// True when `exe` came from the service configuration because the
    /// process itself could not be opened without elevation.
    pub path_from_service: bool,
}

/// Holds a persistent `sysinfo` snapshot so CPU usage can be computed as a
/// delta between refreshes.
#[derive(Debug)]
pub struct ProcessMonitor {
    system: Mutex<System>,
    users: Option<Users>,
    cpu_count: f32,
}

impl ProcessMonitor {
    pub fn new() -> Result<Self, SystemError> {
        let mut system = System::new().map_err(|e| SystemError::Unavailable(e.to_string()))?;
        system.refresh_processes_specifics(ProcessesToUpdate::All, true, refresh_kind());
        let users = Users::new_with_refreshed_list().ok();
        #[allow(clippy::cast_precision_loss)]
        let cpu_count =
            std::thread::available_parallelism().map_or(1, std::num::NonZero::get) as f32;
        Ok(Self {
            system: Mutex::new(system),
            users,
            cpu_count,
        })
    }

    /// Refreshes and returns all processes visible to the current user.
    pub fn snapshot(&self) -> Result<Vec<RawProcess>, SystemError> {
        let mut system = self.system.lock().map_err(|_| SystemError::Poisoned)?;
        system.refresh_processes_specifics(ProcessesToUpdate::All, true, refresh_kind());
        let service_paths = service_image_paths();

        Ok(system
            .processes()
            .values()
            .map(|p| {
                let direct = p
                    .exe()
                    .map(PathBuf::from)
                    .filter(|e| !e.as_os_str().is_empty())
                    .or_else(|| image_path(p.pid().as_u32()));
                let from_service = direct
                    .is_none()
                    .then(|| service_paths.get(&p.pid().as_u32()).cloned())
                    .flatten();
                let cmd = p.cmd();
                let command_line = (!cmd.is_empty()).then(|| join_command_line(cmd));
                let started_at = i64::try_from(p.start_time())
                    .ok()
                    .filter(|s| *s > 0)
                    .and_then(|s| DateTime::from_timestamp(s, 0));
                RawProcess {
                    pid: p.pid().as_u32(),
                    parent_pid: p.parent().map(sysinfo::Pid::as_u32),
                    name: p.name().to_string_lossy().into_owned(),
                    path_from_service: from_service.is_some(),
                    exe: direct.or(from_service),
                    command_line,
                    user: p
                        .user_id()
                        .and_then(|uid| self.users.as_ref()?.get_user_by_id(uid))
                        .map(|u| u.name().to_string()),
                    cpu_percent: (p.cpu_usage() / self.cpu_count).clamp(0.0, 100.0),
                    memory_kib: u32::try_from(p.memory() / 1024).unwrap_or(u32::MAX),
                    started_at,
                }
            })
            .collect())
    }
}

/// Reads a process image path using the minimal access right
/// (`PROCESS_QUERY_LIMITED_INFORMATION`). Unlike the rights `sysinfo`
/// requests, this succeeds for most service processes without elevation;
/// only protected processes (e.g. csrss, Defender) still refuse.
#[cfg(windows)]
fn image_path(pid: u32) -> Option<PathBuf> {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Threading::{
        OpenProcess, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
        QueryFullProcessImageNameW,
    };
    use windows::core::PWSTR;

    if pid == 0 || pid == 4 {
        return None;
    }
    // SAFETY: the handle is checked, used for one query, and closed once;
    // the buffer length is passed in and updated by the API.
    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
        let mut buf = [0u16; 1024];
        let mut len = u32::try_from(buf.len()).unwrap_or(0);
        let result = QueryFullProcessImageNameW(
            handle,
            PROCESS_NAME_WIN32,
            PWSTR(buf.as_mut_ptr()),
            &raw mut len,
        );
        let _ = CloseHandle(handle);
        result.ok()?;
        Some(PathBuf::from(String::from_utf16_lossy(
            &buf[..len as usize],
        )))
    }
}

#[cfg(not(windows))]
fn image_path(_pid: u32) -> Option<PathBuf> {
    None
}

/// Maps the PIDs of running services to the executable configured for the
/// service. Any user may enumerate services and read their configuration,
/// so this recovers paths for service processes a standard user cannot open.
#[cfg(windows)]
fn service_image_paths() -> HashMap<u32, PathBuf> {
    use windows::Win32::System::Services::{
        CloseServiceHandle, ENUM_SERVICE_STATUS_PROCESSW, EnumServicesStatusExW, OpenSCManagerW,
        SC_ENUM_PROCESS_INFO, SC_MANAGER_ENUMERATE_SERVICE, SERVICE_ACTIVE, SERVICE_WIN32,
    };
    use windows::core::PCWSTR;
    use winreg::RegKey;
    use winreg::enums::{HKEY_LOCAL_MACHINE, KEY_READ};

    let mut pids: Vec<(u32, String)> = Vec::new();
    // SAFETY: the SCM handle is closed once; the buffer is sized by the first
    // call and entries are read only within the bytes the API reports.
    unsafe {
        let Ok(scm) = OpenSCManagerW(PCWSTR::null(), PCWSTR::null(), SC_MANAGER_ENUMERATE_SERVICE)
        else {
            return HashMap::new();
        };
        let mut needed = 0u32;
        let mut count = 0u32;
        let _ = EnumServicesStatusExW(
            scm,
            SC_ENUM_PROCESS_INFO,
            SERVICE_WIN32,
            SERVICE_ACTIVE,
            None,
            &raw mut needed,
            &raw mut count,
            None,
            PCWSTR::null(),
        );
        // 8-byte aligned buffer for the struct array.
        let mut buf = vec![0u64; (needed as usize).div_ceil(8) + 16];
        let bytes = std::slice::from_raw_parts_mut(buf.as_mut_ptr().cast::<u8>(), buf.len() * 8);
        if EnumServicesStatusExW(
            scm,
            SC_ENUM_PROCESS_INFO,
            SERVICE_WIN32,
            SERVICE_ACTIVE,
            Some(bytes),
            &raw mut needed,
            &raw mut count,
            None,
            PCWSTR::null(),
        )
        .is_ok()
        {
            let entries = std::slice::from_raw_parts(
                buf.as_ptr().cast::<ENUM_SERVICE_STATUS_PROCESSW>(),
                count as usize,
            );
            for e in entries {
                let pid = e.ServiceStatusProcess.dwProcessId;
                if pid != 0
                    && let Ok(name) = e.lpServiceName.to_string()
                {
                    pids.push((pid, name));
                }
            }
        }
        let _ = CloseServiceHandle(scm);
    }

    let services = RegKey::predef(HKEY_LOCAL_MACHINE)
        .open_subkey_with_flags(r"SYSTEM\CurrentControlSet\Services", KEY_READ);
    let Ok(services) = services else {
        return HashMap::new();
    };
    let env = |n: &str| std::env::var(n).ok();
    let locations = crate::locations::known_locations();
    pids.into_iter()
        .filter_map(|(pid, name)| {
            let image: String = services
                .open_subkey_with_flags(&name, KEY_READ)
                .ok()?
                .get_value("ImagePath")
                .ok()?;
            let expanded = crate::startup::expand_env(&image, env);
            let exe = tevriq_core::assess::executable_from_command(&expanded, |p| {
                std::path::Path::new(p).is_file()
            })?;
            Some((pid, PathBuf::from(locations.resolve_image_path(&exe))))
        })
        .collect()
}

#[cfg(not(windows))]
fn service_image_paths() -> HashMap<u32, PathBuf> {
    HashMap::new()
}

fn refresh_kind() -> ProcessRefreshKind {
    ProcessRefreshKind::nothing()
        .with_cpu()
        .with_memory()
        .with_exe(UpdateKind::OnlyIfNotSet)
        .with_cmd(UpdateKind::OnlyIfNotSet)
        .with_user(UpdateKind::OnlyIfNotSet)
}

fn join_command_line(parts: &[std::ffi::OsString]) -> String {
    parts
        .iter()
        .map(|p| {
            let s = p.to_string_lossy();
            if s.contains(' ') && !s.starts_with('"') {
                format!("\"{s}\"")
            } else {
                s.into_owned()
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

/// PIDs 0 and 4 are always the idle process and the kernel. They have no
/// image file to verify.
fn kernel_assessment(pid: u32) -> Option<Assessment> {
    matches!(pid, 0 | 4).then(|| Assessment {
        verdict: Verdict::Clean,
        confidence: Confidence::High,
        reasons: vec![Evidence::new(
            "Windows kernel",
            "Part of the Windows kernel. It has no program file to inspect.",
        )],
    })
}

/// Verifies signatures (in parallel, once per unique executable) and
/// assesses every process.
pub fn assess_processes(
    raw: &[RawProcess],
    signatures: &SignatureCache,
    locations: &KnownLocations,
) -> Vec<ProcessInfo> {
    let unique: HashSet<&PathBuf> = raw.iter().filter_map(|p| p.exe.as_ref()).collect();
    let verified: HashMap<&PathBuf, SignatureInfo> = unique
        .into_par_iter()
        .map(|path| (path, signatures.verify(path)))
        .collect();

    let mut out: Vec<ProcessInfo> = raw
        .iter()
        .map(|p| {
            let path = p.exe.as_ref().map(|e| e.display().to_string());
            let location = path
                .as_deref()
                .map_or(LocationKind::Unknown, |s| locations.classify(s));
            let signature = p
                .exe
                .as_ref()
                .and_then(|e| verified.get(e).cloned())
                .unwrap_or_else(SignatureInfo::unavailable);
            let assessment =
                kernel_assessment(p.pid).unwrap_or_else(|| assess_executable(&signature, location));
            ProcessInfo {
                pid: p.pid,
                parent_pid: p.parent_pid,
                name: p.name.clone(),
                path,
                command_line: p.command_line.clone(),
                user: p.user.clone(),
                cpu_percent: p.cpu_percent,
                memory_kib: p.memory_kib,
                started_at: p.started_at,
                location,
                signature,
                assessment,
            }
        })
        .collect();
    out.sort_by(|a, b| {
        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
            .then(a.pid.cmp(&b.pid))
    });
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn joins_and_quotes_arguments() {
        let parts =
            [r"C:\Program Files\App\a.exe", "--flag", "two words"].map(std::ffi::OsString::from);
        assert_eq!(
            join_command_line(&parts),
            r#""C:\Program Files\App\a.exe" --flag "two words""#
        );
    }

    #[test]
    fn kernel_pids_are_trusted() {
        assert_eq!(kernel_assessment(4).unwrap().verdict, Verdict::Clean);
        assert!(kernel_assessment(1234).is_none());
    }

    #[cfg(windows)]
    #[test]
    fn snapshot_includes_current_process() {
        let monitor = ProcessMonitor::new().unwrap();
        let processes = monitor.snapshot().unwrap();
        let me = std::process::id();
        let current = processes
            .iter()
            .find(|p| p.pid == me)
            .expect("own process listed");
        assert!(current.exe.is_some());
    }

    #[cfg(windows)]
    #[test]
    fn assesses_real_processes() {
        let monitor = ProcessMonitor::new().unwrap();
        let cache = SignatureCache::new();
        let locations = crate::locations::known_locations();
        let infos = assess_processes(&monitor.snapshot().unwrap(), &cache, &locations);
        assert!(infos.len() > 10);
        let system = infos.iter().find(|p| p.pid == 4).expect("System process");
        assert_eq!(system.assessment.verdict, Verdict::Clean);
        // At least one catalog-signed Windows process should be trusted.
        assert!(
            infos
                .iter()
                .any(|p| p.name.eq_ignore_ascii_case("svchost.exe")
                    && p.assessment.verdict == Verdict::Clean)
        );
    }
}
