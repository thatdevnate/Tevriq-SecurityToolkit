//! The unified Finding model (see `docs/adr/0006-finding-and-verdict-model.md`).
//!
//! Every result Tevriq produces — from scans, heuristics, health checks, or
//! external intelligence — is a [`Finding`]. The constructor enforces which
//! detection sources may claim a [`Verdict::Malicious`], so a heuristic can
//! never be presented to the user as a confirmed threat.

use jiff::Timestamp;
use serde::{Deserialize, Serialize};
use specta::Type;
use uuid::Uuid;

/// Stable identifier for a finding.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(transparent)]
pub struct FindingId(pub Uuid);

impl FindingId {
    pub fn new() -> Self {
        Self(Uuid::new_v4())
    }
}

impl Default for FindingId {
    fn default() -> Self {
        Self::new()
    }
}

/// How confident Tevriq is that something is harmful.
///
/// Ordered from least to most concerning so verdicts can be compared.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, Type,
)]
#[serde(rename_all = "snake_case")]
pub enum Verdict {
    /// Positively verified as trustworthy (e.g. a valid, trusted signature).
    Clean,
    /// No information either way.
    Unknown,
    /// Matches a heuristic or generic rule; requires human judgment.
    Suspicious,
    /// Potentially unwanted application (adware, bundleware, etc.).
    Pua,
    /// Confirmed malicious by an authoritative source.
    Malicious,
}

impl Verdict {
    /// Whether this verdict should draw the user's attention.
    pub fn needs_attention(self) -> bool {
        matches!(self, Self::Suspicious | Self::Pua | Self::Malicious)
    }
}

/// How much impact a finding has if it is real.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, Type,
)]
#[serde(rename_all = "snake_case")]
pub enum Severity {
    Info,
    Low,
    Medium,
    High,
    Critical,
}

/// How certain the detection source is about its own verdict.
#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize, Type,
)]
#[serde(rename_all = "snake_case")]
pub enum Confidence {
    Low,
    Medium,
    High,
}

/// What kind of object a finding is about.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(rename_all = "snake_case")]
pub enum FindingKind {
    File,
    Process,
    Connection,
    StartupEntry,
    HealthCheck,
}

/// Where a finding came from.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize, Type)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum DetectionSource {
    /// Exact SHA-256 match against a curated known-bad hash set.
    HashDb { set: String },
    /// A YARA rule matched.
    Yara { rule: String, namespace: String },
    /// A built-in heuristic fired.
    Heuristic { id: String },
    /// `VirusTotal` lookup with the number of engines flagging the file.
    VirusTotal {
        detections: u32,
        total: u32,
        threshold: u32,
    },
    /// A system configuration / health check.
    HealthCheck { id: String },
}

impl DetectionSource {
    /// Only authoritative sources may claim a confirmed malicious verdict.
    pub fn can_confirm_malicious(&self) -> bool {
        match self {
            Self::HashDb { .. } => true,
            Self::VirusTotal {
                detections,
                threshold,
                ..
            } => *threshold > 0 && detections >= threshold,
            Self::Yara { .. } | Self::Heuristic { .. } | Self::HealthCheck { .. } => false,
        }
    }
}

/// A single human-readable fact supporting a verdict.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
pub struct Evidence {
    pub label: String,
    pub detail: String,
}

impl Evidence {
    pub fn new(label: impl Into<String>, detail: impl Into<String>) -> Self {
        Self {
            label: label.into(),
            detail: detail.into(),
        }
    }
}

/// Errors raised when constructing an invalid finding.
#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum FindingError {
    #[error("detection source cannot confirm a malicious verdict")]
    UnconfirmedMalicious,
    #[error("a finding that needs attention must include at least one piece of evidence")]
    MissingEvidence,
}

/// A single result produced by any Tevriq module.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub struct Finding {
    pub id: FindingId,
    pub kind: FindingKind,
    pub verdict: Verdict,
    pub severity: Severity,
    pub confidence: Confidence,
    pub source: DetectionSource,
    pub evidence: Vec<Evidence>,
    /// What the finding is about: a file path, process name, registry key, etc.
    pub subject: String,
    /// RFC 3339 timestamp.
    #[specta(type = String)]
    pub observed_at: Timestamp,
}

/// Inputs for [`Finding::new`].
#[derive(Debug, Clone)]
pub struct NewFinding {
    pub kind: FindingKind,
    pub verdict: Verdict,
    pub severity: Severity,
    pub confidence: Confidence,
    pub source: DetectionSource,
    pub evidence: Vec<Evidence>,
    pub subject: String,
}

impl Finding {
    /// Builds a finding, enforcing the verdict rules from ADR 0006.
    ///
    /// # Errors
    /// - [`FindingError::UnconfirmedMalicious`] if a non-authoritative source
    ///   claims [`Verdict::Malicious`].
    /// - [`FindingError::MissingEvidence`] if a finding that needs attention
    ///   carries no evidence.
    pub fn new(input: NewFinding) -> Result<Self, FindingError> {
        if input.verdict == Verdict::Malicious && !input.source.can_confirm_malicious() {
            return Err(FindingError::UnconfirmedMalicious);
        }
        if input.verdict.needs_attention() && input.evidence.is_empty() {
            return Err(FindingError::MissingEvidence);
        }
        Ok(Self {
            id: FindingId::new(),
            kind: input.kind,
            verdict: input.verdict,
            severity: input.severity,
            confidence: input.confidence,
            source: input.source,
            evidence: input.evidence,
            subject: input.subject,
            observed_at: Timestamp::now(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn input(verdict: Verdict, source: DetectionSource) -> NewFinding {
        NewFinding {
            kind: FindingKind::File,
            verdict,
            severity: Severity::High,
            confidence: Confidence::High,
            source,
            evidence: vec![Evidence::new("Match", "test")],
            subject: r"C:\test\sample.bin".into(),
        }
    }

    #[test]
    fn yara_cannot_confirm_malicious() {
        let source = DetectionSource::Yara {
            rule: "Generic_Packer".into(),
            namespace: "default".into(),
        };
        assert_eq!(
            Finding::new(input(Verdict::Malicious, source)),
            Err(FindingError::UnconfirmedMalicious)
        );
    }

    #[test]
    fn heuristic_cannot_confirm_malicious() {
        let source = DetectionSource::Heuristic {
            id: "unsigned_in_temp".into(),
        };
        assert!(Finding::new(input(Verdict::Malicious, source)).is_err());
    }

    #[test]
    fn hash_db_can_confirm_malicious() {
        let source = DetectionSource::HashDb {
            set: "malwarebazaar".into(),
        };
        let finding = Finding::new(input(Verdict::Malicious, source)).unwrap();
        assert_eq!(finding.verdict, Verdict::Malicious);
    }

    #[test]
    fn virustotal_requires_threshold() {
        let below = DetectionSource::VirusTotal {
            detections: 2,
            total: 70,
            threshold: 5,
        };
        let at = DetectionSource::VirusTotal {
            detections: 5,
            total: 70,
            threshold: 5,
        };
        let zero_threshold = DetectionSource::VirusTotal {
            detections: 0,
            total: 70,
            threshold: 0,
        };
        assert!(!below.can_confirm_malicious());
        assert!(at.can_confirm_malicious());
        assert!(!zero_threshold.can_confirm_malicious());
    }

    #[test]
    fn attention_findings_require_evidence() {
        let mut i = input(
            Verdict::Suspicious,
            DetectionSource::Heuristic { id: "x".into() },
        );
        i.evidence.clear();
        assert_eq!(Finding::new(i), Err(FindingError::MissingEvidence));
    }

    #[test]
    fn verdicts_are_ordered_by_concern() {
        assert!(Verdict::Malicious > Verdict::Suspicious);
        assert!(Verdict::Suspicious > Verdict::Unknown);
        assert!(!Verdict::Clean.needs_attention());
    }

    #[test]
    fn serializes_with_snake_case_tags() {
        let source = DetectionSource::HashDb { set: "x".into() };
        let json = serde_json::to_string(&source).unwrap();
        assert_eq!(json, r#"{"type":"hash_db","set":"x"}"#);
    }
}
