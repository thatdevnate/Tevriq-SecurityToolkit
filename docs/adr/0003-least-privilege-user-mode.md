# 0003. Run as standard user in user mode only

- Status: Accepted
- Date: 2026-12-12

## Context

Some features (full-disk scans, protected process details, quarantining files
in protected locations, certain health checks) work better with administrator
rights. Running the whole GUI elevated, or installing a privileged Windows
service, would enlarge the attack surface: any WebView or IPC bug would run
with admin rights.

## Decision

- The app manifest uses `requestedExecutionLevel = asInvoker`.
- The installer is a **per-user** NSIS install that needs no admin prompt.
- Admin-only operations launch a short-lived, elevated `tevriq-cli` process
  for that single task, with narrowly validated arguments, and return results.
- No persistent Windows service.

## Consequences

- Some data is unavailable without elevation; the UI must label it
  ("Limited without administrator rights") instead of failing silently.
- The elevated path is small, auditable, and covered by the threat model.
