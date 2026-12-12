# 0005. SQLite via rusqlite with refinery migrations

- Status: Accepted
- Date: 2026-12-12

## Context

Tevriq stores settings, scan history, findings, quarantine metadata, and
known-bad hash sets locally. Options considered: `sqlx` (async, compile-time
checked queries), `rusqlite` (synchronous, mature), and an embedded key-value
store.

## Decision

Use **SQLite** through **`rusqlite`** with the `bundled` feature, WAL mode,
and **`refinery`** for versioned migrations. Database access sits behind
repository types in `tevriq-storage`; blocking calls run via
`spawn_blocking`.

## Consequences

- No system SQLite dependency; consistent behavior on every machine.
- Simple, predictable, synchronous code for a local single-user database.
- No compile-time query checking; mitigated by repository-level tests.
- Database lives in `%LOCALAPPDATA%\Tevriq\tevriq.db` and never leaves the
  machine.
