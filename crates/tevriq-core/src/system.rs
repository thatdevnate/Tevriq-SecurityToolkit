//! Domain types for live system inventory: processes, network connections,
//! and startup entries. Collected by `tevriq-system`, assessed by
//! [`crate::assess`].

use jiff::Timestamp;
use serde::{Deserialize, Serialize};
use specta::Type;

use crate::{Confidence, Evidence, Verdict};

/// Result of verifying an executable's digital signature.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct SignatureInfo {
    pub status: SignatureStatus,
    /// Subject name of the signing certificate, e.g. "Microsoft Windows".
    pub signer: Option<String>,
    pub kind: Option<SignatureKind>,
}

impl SignatureInfo {
    pub fn unavailable() -> Self {
        Self {
            status: SignatureStatus::Unavailable,
            signer: None,
            kind: None,
        }
    }

    pub fn unsigned() -> Self {
        Self {
            status: SignatureStatus::Unsigned,
            signer: None,
            kind: None,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum SignatureStatus {
    /// Signed, and the certificate chains to a trusted root.
    Valid,
    /// A signature is present but invalid: untrusted root, revoked, expired
    /// without timestamp, or the file was modified after signing.
    Invalid,
    /// No signature found (embedded or catalog).
    Unsigned,
    /// The file could not be inspected (missing path, access denied).
    Unavailable,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum SignatureKind {
    /// Signature embedded in the file itself.
    Embedded,
    /// File hash listed in a signed Windows security catalog.
    Catalog,
}

/// Tevriq's judgment of an item plus the reasons behind it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct Assessment {
    pub verdict: Verdict,
    pub confidence: Confidence,
    pub reasons: Vec<Evidence>,
}

/// Broad category of where an executable lives on disk.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum LocationKind {
    /// Under the Windows directory.
    System,
    /// Under Program Files (admin-writable only).
    ProgramFiles,
    /// A location any standard user can write to: Temp, `AppData`, Downloads,
    /// Desktop, Public, etc. Malware favors these.
    UserWritable,
    Other,
    Unknown,
}

/// A running process.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct ProcessInfo {
    pub pid: u32,
    pub parent_pid: Option<u32>,
    pub name: String,
    pub path: Option<String>,
    pub command_line: Option<String>,
    pub user: Option<String>,
    pub cpu_percent: f32,
    /// Resident memory in KiB (kept within 32 bits for the IPC layer).
    pub memory_kib: u32,
    /// RFC 3339 timestamp.
    #[specta(type = Option<String>)]
    pub started_at: Option<Timestamp>,
    pub location: LocationKind,
    pub signature: SignatureInfo,
    pub assessment: Assessment,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum Protocol {
    Tcp,
    Udp,
}

/// TCP connection state (UDP sockets have none).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum TcpState {
    Closed,
    Listen,
    SynSent,
    SynReceived,
    Established,
    FinWait1,
    FinWait2,
    CloseWait,
    Closing,
    LastAck,
    TimeWait,
    DeleteTcb,
    Unknown,
}

/// Classification of a remote address.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum AddressScope {
    Loopback,
    /// RFC 1918 / unique-local / link-local: your own network.
    Private,
    /// Routable on the internet.
    Public,
    /// 0.0.0.0 / :: (any interface).
    Unspecified,
}

/// An open socket and the process that owns it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionInfo {
    pub protocol: Protocol,
    pub ip_version: u8,
    pub local_address: String,
    pub local_port: u16,
    pub remote_address: Option<String>,
    pub remote_port: Option<u16>,
    pub remote_scope: Option<AddressScope>,
    pub state: Option<TcpState>,
    pub pid: u32,
    pub process_name: Option<String>,
    pub process_path: Option<String>,
    /// Verdict of the owning process, if known.
    pub process_verdict: Option<Verdict>,
}

/// Where an auto-start entry is registered.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum StartupSource {
    Registry { key: String, value: String },
    StartupFolder { path: String },
    Service { name: String },
    ScheduledTask { path: String },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum StartupScope {
    CurrentUser,
    AllUsers,
}

/// A program configured to run automatically.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct StartupItem {
    /// Stable identifier derived from the source.
    pub id: String,
    pub name: String,
    pub command: String,
    pub executable: Option<String>,
    pub file_exists: bool,
    pub source: StartupSource,
    pub scope: StartupScope,
    /// `None` when Windows does not track an enabled/disabled state.
    pub enabled: Option<bool>,
    pub location: LocationKind,
    pub signature: SignatureInfo,
    pub assessment: Assessment,
}

/// Facts about the current session that affect what Tevriq can see.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct SystemContext {
    pub is_elevated: bool,
    pub computer_name: Option<String>,
    pub user_name: Option<String>,
}
