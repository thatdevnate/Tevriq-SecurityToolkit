# 0006. Unified Finding and Verdict model

- Status: Accepted
- Date: 2026-12-12

## Context

Tevriq produces results from many sources: hash matches, YARA rules,
heuristics, health checks, VirusTotal. Users must be able to tell a confirmed
threat from something that merely looks unusual. If each module invents its
own result shape, that distinction erodes.

## Decision

All results are expressed as a single `Finding` type in `tevriq-core` with a
`Verdict` (`Clean`, `Unknown`, `Suspicious`, `Pua`, `Malicious`), `Severity`,
`Confidence`, `DetectionSource`, and a list of human-readable `Evidence`.

Only two sources may produce `Malicious`:

1. An exact SHA-256 match against a curated known-bad hash set.
2. A VirusTotal detection count at or above a user-configurable threshold.

YARA rules and heuristics produce `Suspicious` or `Pua` at most. This is
enforced in the constructor logic, not left to callers.

## Consequences

- The UI can render every module's results with one set of components.
- "Suspicious" vs. "confirmed" is guaranteed by the type system.
- Reports, history, and AI explanations all consume one stable schema.
