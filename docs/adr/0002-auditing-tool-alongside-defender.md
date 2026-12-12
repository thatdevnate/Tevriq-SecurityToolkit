# 0002. Position as an auditing tool alongside Defender, not an antivirus

- Status: Accepted
- Date: 2026-12-12

## Context

Real-time malware protection on Windows requires a kernel minifilter driver
signed through Microsoft's attestation process. Hash-based detection only
catches exact known samples, and Microsoft Defender already ships a far larger
signature corpus. Marketing Tevriq as an antivirus would invite comparisons it
cannot win and could encourage users to disable Defender.

## Decision

Tevriq is a **security auditing and triage tool** that complements Defender.
It focuses on visibility Defender does not surface well — process signers,
startup persistence, network ownership, configuration health — plus on-demand
scanning with explained, evidence-backed findings.

Tevriq will never: install drivers, hook processes, disable or reconfigure
Defender, or register itself as the system antivirus with Security Center.

## Consequences

- No real-time protection; scanning is on-demand or scheduled.
- README and UI state clearly that Tevriq does not replace Defender.
- Scope stays achievable and the value proposition stays honest.
