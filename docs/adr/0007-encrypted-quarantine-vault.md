# 0007. Encrypted, reversible quarantine vault

- Status: Accepted
- Date: 2026-12-12

## Context

Quarantine must neutralize a file without destroying it, and must be fully
reversible. Moving the wrong file (for example a system binary) can break
Windows. A quarantined file left in plain form could be executed accidentally
or re-detected by Defender.

## Decision

- Quarantine is always user-initiated; never automatic.
- Files are moved into `%LOCALAPPDATA%\io.github.thatdevnate.tevriq\quarantine\`, encrypted with
  AES-256-GCM using a per-install key stored via Windows DPAPI, and renamed to
  an opaque ID.
- Metadata (original path, SHA-256, size, ACL snapshot, timestamps, reason)
  is stored in SQLite.
- Restore decrypts, verifies the hash, and returns the file to its original
  location, handling conflicts explicitly.
- Permanent deletion requires a separate explicit confirmation.
- Files under `C:\Windows`, `Program Files`, or signed by Microsoft require an
  additional high-risk confirmation.

## Consequences

- Quarantined files cannot run and are not re-flagged by Defender.
- Encryption that writes many files may resemble ransomware to heuristics or
  be blocked by Controlled Folder Access; the app must handle these errors
  clearly. Code signing (M7) reduces false-positive risk.
- This module receives the heaviest test coverage.
