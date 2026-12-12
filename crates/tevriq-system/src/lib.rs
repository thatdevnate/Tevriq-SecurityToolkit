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
