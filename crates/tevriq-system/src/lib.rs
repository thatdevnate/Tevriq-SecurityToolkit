//! Windows system inventory for Tevriq.
//!
//! Collects raw data from the operating system — processes, sockets,
//! auto-start entries, signatures — and hands it to the pure assessment
//! rules in `tevriq-core`. Everything here is read-only: this crate never
//! modifies, terminates, or deletes anything.

pub mod locations;
pub mod network;
pub mod privilege;
pub mod process;
pub mod signature;
pub mod startup;

/// Errors from system inventory collection.
#[derive(Debug, thiserror::Error)]
pub enum SystemError {
    #[error("Windows API call failed with error code {0}")]
    Win32(u32),
    #[error("system information unavailable: {0}")]
    Unavailable(String),
    #[error("this feature is only supported on Windows")]
    Unsupported,
    #[error("internal lock poisoned")]
    Poisoned,
}

use std::collections::HashMap;

use tevriq_core::assess::KnownLocations;
use tevriq_core::system::{ConnectionInfo, ProcessInfo, StartupItem};

/// One-stop facade over the inventory collectors. Holds the state that
/// should live for the whole session: the process monitor (for CPU deltas),
/// the signature cache, and the known folder locations.
#[derive(Debug)]
pub struct Inventory {
    monitor: process::ProcessMonitor,
    signatures: signature::SignatureCache,
    locations: KnownLocations,
}

impl Inventory {
    pub fn new() -> Result<Self, SystemError> {
        Ok(Self {
            monitor: process::ProcessMonitor::new()?,
            signatures: signature::SignatureCache::new(),
            locations: locations::known_locations(),
        })
    }

    /// Running processes with signatures and assessments.
    pub fn processes(&self) -> Result<Vec<ProcessInfo>, SystemError> {
        let raw = self.monitor.snapshot()?;
        Ok(process::assess_processes(
            &raw,
            &self.signatures,
            &self.locations,
        ))
    }

    /// Open sockets joined with their owning processes.
    pub fn connections(&self) -> Result<Vec<ConnectionInfo>, SystemError> {
        let sockets = network::list_sockets()?;
        let by_pid: HashMap<u32, (String, Option<String>, tevriq_core::Verdict)> = self
            .processes()?
            .into_iter()
            .map(|p| (p.pid, (p.name, p.path, p.assessment.verdict)))
            .collect();
        let mut out = network::enrich(sockets, &by_pid);
        out.sort_by(|a, b| {
            a.process_name
                .as_deref()
                .unwrap_or("")
                .to_lowercase()
                .cmp(&b.process_name.as_deref().unwrap_or("").to_lowercase())
                .then(a.local_port.cmp(&b.local_port))
        });
        Ok(out)
    }

    /// Every auto-start entry with signatures and assessments.
    pub fn startup_items(&self) -> Vec<StartupItem> {
        startup::assess_entries(startup::collect(), &self.signatures, &self.locations)
    }
}
