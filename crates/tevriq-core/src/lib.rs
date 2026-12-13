//! Core domain types for Tevriq.
//!
//! This crate is platform-independent and has no knowledge of Tauri, SQLite,
//! or Windows APIs. Every other crate builds on the types defined here.

pub mod assess;
pub mod finding;
pub mod settings;
pub mod system;

pub use finding::{
    Confidence, DetectionSource, Evidence, Finding, FindingError, FindingId, FindingKind,
    NewFinding, Severity, Verdict,
};
pub use settings::Settings;

/// Product name used for data directories, logs, and UI.
pub const APP_NAME: &str = "Tevriq";
