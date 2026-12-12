-- Initial schema.
-- Settings are stored as one JSON document so new fields need no migration.
CREATE TABLE settings (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    document    TEXT    NOT NULL,
    updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Append-only audit trail of security-relevant actions taken in the app
-- (quarantine, restore, external lookups). Used from M3 onward.
CREATE TABLE audit_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    occurred_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    action      TEXT    NOT NULL,
    subject     TEXT,
    detail      TEXT
);

CREATE INDEX idx_audit_log_occurred_at ON audit_log (occurred_at);
