# 0005. SQLite via rusqlite with embedded migrations

- Status: Accepted
- Date: 2026-12-12

## Context

Tevriq stores settings, scan history, findings, quarantine metadata, and
known-bad hash sets locally. Options considered: `sqlx` (async, compile-time
checked queries), `rusqlite` (synchronous, mature), and an embedded key-value
store.

## Decision

Use **SQLite** through **`rusqlite`** with the `bundled` feature and WAL mode.
Schema migrations are plain SQL files embedded at compile time and applied by
a small runner keyed on `PRAGMA user_version`; each migration runs in a
transaction together with its version bump. A dedicated migration crate
(`refinery`) was considered but rejected: it pins its own `rusqlite` version,
which couples upgrades of two crates for roughly 40 lines of logic. Database access sits behind
repository types in `tevriq-storage`; blocking calls run via
`spawn_blocking`.

## Consequences

- No system SQLite dependency; consistent behavior on every machine.
- Simple, predictable, synchronous code for a local single-user database.
- No compile-time query checking; mitigated by repository-level tests.
- Databases created by a newer Tevriq are refused rather than corrupted.
- Database lives in `%LOCALAPPDATA%\io.github.thatdevnate.tevriq\tevriq.db` and never leaves the
  machine.
