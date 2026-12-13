//! User-configurable application settings.
//!
//! Settings are stored as a single JSON document. Every field has a serde
//! default so older stored documents keep loading as new fields are added.

use serde::{Deserialize, Serialize};
use specta::Type;

/// All persisted user preferences.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize, Type)]
#[serde(default, rename_all = "camelCase")]
pub struct Settings {
    pub appearance: AppearanceSettings,
    pub privacy: PrivacySettings,
}

#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize, Type)]
#[serde(default, rename_all = "camelCase")]
pub struct AppearanceSettings {
    /// Disable non-essential animations regardless of the OS preference.
    pub reduce_motion: bool,
    /// Use a denser layout for data tables.
    pub compact_tables: bool,
}

/// Privacy controls. Everything that could send data off the machine is
/// disabled by default (see ADR 0009).
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize, Type)]
#[serde(default, rename_all = "camelCase")]
pub struct PrivacySettings {
    /// Master switch for any outbound integration (`VirusTotal`, AI).
    pub allow_external_services: bool,
    /// Replace the Windows user name, computer name, and profile folder in
    /// everything Tevriq displays. Useful for screenshots and screen sharing.
    pub hide_personal_details: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn external_services_are_off_by_default() {
        assert!(!Settings::default().privacy.allow_external_services);
    }

    #[test]
    fn personal_details_are_shown_by_default() {
        assert!(!Settings::default().privacy.hide_personal_details);
    }

    #[test]
    fn missing_fields_fall_back_to_defaults() {
        let parsed: Settings = serde_json::from_str(r#"{"appearance":{"reduceMotion":true}}"#)
            .expect("partial settings should parse");
        assert!(parsed.appearance.reduce_motion);
        assert!(!parsed.appearance.compact_tables);
        assert_eq!(parsed.privacy, PrivacySettings::default());
    }

    #[test]
    fn unknown_fields_are_ignored() {
        let parsed: Settings = serde_json::from_str(r#"{"futureFeature":42}"#).unwrap();
        assert_eq!(parsed, Settings::default());
    }
}
