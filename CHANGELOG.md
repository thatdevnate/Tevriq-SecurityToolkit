# Changelog

All notable changes to Tevriq are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- New light visual design: white cards, a lime accent, quick-access tiles,
  and a dashboard led by a live program-trust gauge, a status legend,
  per-area status bars, and a ranked needs-attention list.
- **Hide personal details** privacy mode: replaces the Windows user name, PC
  name, profile folder, and this PC's public IP address in everything Tevriq
  shows.
- `scripts/capture-screenshots.ps1` for reproducible README screenshots.

### Fixed
- Startup entries that name a program without a folder (such as
  `explorer.exe` in Winlogon) are now resolved the way Windows does instead of
  being reported as missing.
- Processes that cannot be inspected without administrator rights show
  "—" for CPU and memory instead of a misleading 0.
- App data moved out of the install folder.
- Replaced the unmaintained `chrono` dependency (RUSTSEC-2026-0543).

### Changed
- Install instructions now ask users to verify the SHA-256 checksum instead of
  telling them to bypass SmartScreen.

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
