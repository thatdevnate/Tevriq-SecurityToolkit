# 0004. YARA-X for rule-based detection

- Status: Accepted
- Date: 2026-12-12

## Context

YARA is the industry standard for pattern-based malware rules. The classic
implementation (`libyara`, C) requires a C toolchain and bindings on Windows
and has a history of memory-safety bugs when parsing hostile files.

## Decision

Use **YARA-X**, VirusTotal's Rust implementation of YARA, as a library crate.

## Consequences

- Pure-Rust build; no C dependency to manage in CI.
- Memory-safe scanning of untrusted input.
- A small number of legacy YARA rules may need adjustment for YARA-X
  compatibility; rule sets are validated at build time.
- Bundled rule sets are tracked with their licenses under `rules/`.
- YARA matches produce `Suspicious` verdicts at most (see ADR 0006).
