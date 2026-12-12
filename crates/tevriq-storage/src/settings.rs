//! Settings repository.

use rusqlite::{OptionalExtension, params};
use tevriq_core::Settings;

use crate::{Database, Result};

impl Database {
    /// Loads settings, returning defaults if none have been saved yet.
    pub fn load_settings(&self) -> Result<Settings> {
        let conn = self.conn()?;
        let document: Option<String> = conn
            .query_row("SELECT document FROM settings WHERE id = 1", [], |row| {
                row.get(0)
            })
            .optional()?;

        match document {
            None => Ok(Settings::default()),
            Some(json) => Ok(serde_json::from_str(&json)?),
        }
    }

    /// Persists settings, replacing any previous document.
    pub fn save_settings(&self, settings: &Settings) -> Result<()> {
        let json = serde_json::to_string(settings)?;
        self.conn()?.execute(
            "INSERT INTO settings (id, document) VALUES (1, ?1)
             ON CONFLICT(id) DO UPDATE SET
                document = excluded.document,
                updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
            params![json],
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use crate::{Database, StorageError};
    use tevriq_core::Settings;

    #[test]
    fn returns_defaults_when_empty() {
        let db = Database::open_in_memory().unwrap();
        assert_eq!(db.load_settings().unwrap(), Settings::default());
    }

    #[test]
    fn round_trips_settings() {
        let db = Database::open_in_memory().unwrap();
        let mut settings = Settings::default();
        settings.appearance.reduce_motion = true;
        db.save_settings(&settings).unwrap();
        db.save_settings(&settings).unwrap();
        assert_eq!(db.load_settings().unwrap(), settings);
    }

    #[test]
    fn reports_corrupt_documents() {
        let db = Database::open_in_memory().unwrap();
        db.conn()
            .unwrap()
            .execute(
                "INSERT INTO settings (id, document) VALUES (1, 'not json')",
                [],
            )
            .unwrap();
        assert!(matches!(db.load_settings(), Err(StorageError::Corrupt(_))));
    }
}
