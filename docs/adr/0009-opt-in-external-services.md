# 0009. External services are opt-in and consent-gated

- Status: Accepted
- Date: 2026-12-12

## Context

VirusTotal lookups and AI explanations add real value but send data off the
machine. Uploading a user's file to a third party can leak private documents,
and VirusTotal submissions are visible to its paid subscribers.

## Decision

- Both integrations are **off by default** and require the user's own API key,
  stored in Windows Credential Manager.
- **VirusTotal:** hash lookups only. File upload is a separate, explicit action
  with a privacy warning, never batched or automatic. Requests respect the
  public API rate limits; the public API is for non-commercial use.
- **AI explanations:** send finding metadata only (type, rule name, signer,
  path with the Windows username redacted) — never file contents. The user can
  preview the exact payload before sending. The provider is pluggable.
- All outbound requests are logged locally (endpoint and timestamp, not keys).

## Consequences

- Tevriq is fully functional offline.
- Users stay in control of what leaves their machine.
- Some convenience is traded for privacy; this is intentional.
