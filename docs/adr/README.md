# Architecture Decision Records

Each ADR captures one significant decision: the context, the choice, and its
consequences. ADRs are immutable once accepted; a changed decision gets a new
ADR that supersedes the old one.

| # | Decision | Status |
|---|---|---|
| [0001](0001-tauri-rust-react.md) | Tauri 2 + Rust + React/TypeScript | Accepted |
| [0002](0002-auditing-tool-alongside-defender.md) | Position as an auditing tool alongside Defender, not an antivirus | Accepted |
| [0003](0003-least-privilege-user-mode.md) | Run as standard user in user mode only | Accepted |
| [0004](0004-yara-x.md) | YARA-X for rule-based detection | Accepted |
| [0005](0005-sqlite-rusqlite.md) | SQLite via rusqlite with refinery migrations | Accepted |
| [0006](0006-finding-and-verdict-model.md) | Unified Finding and Verdict model | Accepted |
| [0007](0007-encrypted-quarantine-vault.md) | Encrypted, reversible quarantine vault | Accepted |
| [0008](0008-scheduled-scans-task-scheduler.md) | Scheduled scans via Task Scheduler + CLI | Accepted |
| [0009](0009-opt-in-external-services.md) | External services are opt-in and consent-gated | Accepted |

## Template

```markdown
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD

## Context
## Decision
## Consequences
```
