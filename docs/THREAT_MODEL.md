# Tevriq Threat Model

This document describes what Tevriq protects, who might attack it, and how the
design responds. It is reviewed at every milestone and whenever a feature adds
a new trust boundary.

Last reviewed: 2026-12-12 (M0)

---

## Assets

| Asset | Why it matters |
|---|---|
| The user's files | Tevriq reads them during scans and can move them into quarantine. |
| System integrity | A bad quarantine or a privileged bug could break Windows. |
| Findings, history, and settings | May reveal installed software, file paths, and usernames. |
| API keys (VirusTotal, AI) | Third-party credentials owned by the user. |
| Quarantined files | Live malware samples; must never execute or leak. |
| Tevriq's release pipeline | A compromised build reaches every user. |

## Trust boundaries

```
 Untrusted files on disk ─┐
 Untrusted network peers ─┤        ┌───────────── Tevriq process (standard user) ─────────────┐
                          └──────► │ Rust core ◄── IPC (validated) ── WebView (React UI)      │
                                   │    │                                                     │
 Windows APIs / WMI ◄──────────────┤    ├──► SQLite (%LOCALAPPDATA%\io.github.thatdevnate.tevriq)                   │
                                   │    ├──► Credential Manager (API keys)                    │
                                   │    └──► HTTPS (VirusTotal / AI) — consent-gated only     │
                                   └──────────────────────┬───────────────────────────────────┘
                                                          │ one-off, validated arguments
                                                          ▼
                                         Elevated tevriq-cli (admin tasks only, M3+)
```

1. **Files being scanned → scanner.** Every file is hostile input.
2. **WebView → Rust core.** The UI is treated as untrusted; Rust validates all
   IPC input.
3. **Tevriq → external services.** Only after explicit consent.
4. **Standard user → elevated helper.** The smallest possible surface.
5. **Source code → release artifact.** The CI/CD supply chain.

## Threats and mitigations

### Malicious files attacking the scanner
- *Threat:* crafted files exploit parser bugs (YARA, PE parsing, archives).
- *Mitigations:* memory-safe Rust and YARA-X; no execution of scanned content;
  file size limits and per-file timeouts; archives are not unpacked until a
  dedicated, sandboxed design exists; reparse points are not followed.

### Compromised or injected UI content
- *Threat:* XSS in the WebView (e.g. a malicious filename rendered as HTML)
  invokes privileged commands.
- *Mitigations:* React escapes all rendered text; strict CSP with no remote
  origins; `freezePrototype`; Tauri capabilities grant only Tevriq's own
  commands (no shell, fs, or http plugins); every command re-validates paths
  and IDs in Rust.

### Privilege escalation
- *Threat:* a bug in the GUI yields administrator rights.
- *Mitigations:* the app runs as `asInvoker`; installs per-user; no Windows
  service. Admin actions use a short-lived elevated CLI with an allow-list of
  operations and strictly validated arguments (ADR 0003).

### Destructive actions
- *Threat:* Tevriq deletes or moves a legitimate system file, breaking Windows.
- *Mitigations:* no automatic deletion or termination; quarantine is reversible
  and encrypted; extra confirmation for Windows, Program Files, and
  Microsoft-signed files; all actions are written to an append-only audit log
  (ADR 0007).

### Data leakage
- *Threat:* file contents, paths, or usernames leave the machine.
- *Mitigations:* nothing is sent by default; per-action consent; hash-only
  VirusTotal lookups; AI requests carry metadata with usernames redacted and a
  payload preview; logs exclude file contents and secrets (ADR 0009).

### Credential theft
- *Threat:* API keys read from disk by other software.
- *Mitigations:* keys stored in Windows Credential Manager, never in SQLite,
  config files, or logs.

### Quarantined malware escaping
- *Threat:* a quarantined sample is executed or exfiltrated.
- *Mitigations:* AES-256-GCM encryption at rest with a DPAPI-protected key;
  opaque filenames with no executable extension; hash verified on restore.

### Supply-chain compromise
- *Threat:* a malicious dependency or tampered release.
- *Mitigations:* `Cargo.lock` and `pnpm-lock.yaml` committed and enforced in
  CI; `cargo-deny` for advisories, licenses, and sources; Dependabot; CodeQL;
  minimal GitHub Actions permissions; signed updater artifacts and code
  signing (M7).

### Interference with Microsoft Defender
- *Threat:* Tevriq degrades the user's primary protection.
- *Mitigations:* no drivers, hooks, or Defender configuration changes; files
  opened read-only with shared access; I/O throttled during scans (ADR 0002).

## Out of scope

- Kernel-mode attackers and rootkits (user-mode tool; documented limitation).
- An attacker who already has administrator rights on the machine.
- Physical access attacks.

## Reporting

See [SECURITY.md](../SECURITY.md).
