# Changelog

All notable changes to Tevriq are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-12

First public preview.

### Added
- **Processes:** every running program with its digital signature (embedded
  and Windows catalog signatures), location, CPU, memory, parent, and command
  line. Service processes that standard users cannot open are resolved through
  the Service Control Manager.
- **Network:** TCP and UDP sockets for IPv4 and IPv6, mapped to the owning
  process, with filters for active, internet-bound, and listening sockets.
- **Startup:** Run/RunOnce registry keys, Winlogon Shell/Userinit, startup
  folders, auto-start services (verifying the real service DLL for
  svchost-hosted services), and scheduled tasks.
- Evidence-based assessments: every verdict lists its reasons. Heuristics such
  as unsigned programs in user-writable folders, encoded or hidden PowerShell,
  and script hosts launching user-writable files can only mark an item
  **Suspicious**, never a confirmed threat.
- Settings with local persistence, rotating logs, and a strict Tauri
  permission model.

### Security
- Runs without administrator rights. Read-only: nothing is modified, stopped,
  or deleted.
- Certificate revocation is checked against the local cache only, so no
  network requests are made.
